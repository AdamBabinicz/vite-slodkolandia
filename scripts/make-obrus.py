import math
import subprocess
import tempfile
from pathlib import Path

W, H = 960, 960
OUT_AVIF = Path(__file__).resolve().parent.parent / "client" / "public" / "img" / "s" / "obrus.avif"
OUT_AVIF.parent.mkdir(parents=True, exist_ok=True)
HORIZON_Y = int(H * 0.56)

buf = bytearray(W * H * 3)
z_buf = [1e9] * (W * H)

def clamp01(v):
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)

def norm(v):
    l = math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]) or 1.0
    return (v[0]/l, v[1]/l, v[2]/l)

def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])

def dot(a, b):
    return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]

def sub(a, b):
    return (a[0]-b[0], a[1]-b[1], a[2]-b[2])

# 1. Tło studyjne (chłodna jasnoszara ściana + miękka podłoga)
for y in range(H):
    if y < HORIZON_Y:
        t = y / HORIZON_Y
        r = 0.895 - 0.042 * t
        g = 0.912 - 0.038 * t
        b = 0.935 - 0.032 * t
    else:
        t = (y - HORIZON_Y) / (H - HORIZON_Y)
        r = 0.835 - 0.072 * t
        g = 0.838 - 0.070 * t
        b = 0.842 - 0.068 * t
    base = y * W * 3
    for x in range(W):
        dx = (x - W * 0.5) / (W * 0.5)
        v = 1.0 - 0.042 * dx * dx
        i = base + x * 3
        buf[i] = int(r * v * 255)
        buf[i + 1] = int(g * v * 255)
        buf[i + 2] = int(b * v * 255)

cam_pos = (1.58, 1.24, 2.34)
target = (0.0, 0.34, 0.0)
fwd = norm(sub(target, cam_pos))
right = norm(cross(fwd, (0.0, 1.0, 0.0)))
up = cross(right, fwd)
focal = 1040.0

def project(p):
    rel = sub(p, cam_pos)
    cx = dot(rel, right)
    cy = dot(rel, up)
    cz = max(0.1, dot(rel, fwd))
    return (W * 0.5 + (cx / cz) * focal, H * 0.52 - (cy / cz) * focal, cz)

TW, TD, TH = 0.88, 0.38, 0.72
R_CORNER = 0.045

# 2. Miękki cień kontaktowy na podłodze
for y in range(HORIZON_Y, H):
    ny = (H * 0.52 - y) / focal
    base = y * W * 3
    for x in range(W):
        nx = (x - W * 0.5) / focal
        rd_x = fwd[0] + nx * right[0] + ny * up[0]
        rd_y = fwd[1] + nx * right[1] + ny * up[1]
        rd_z = fwd[2] + nx * right[2] + ny * up[2]
        if rd_y >= -1e-4:
            continue
        t = -cam_pos[1] / rd_y
        if t <= 0:
            continue
        wx = cam_pos[0] + rd_x * t - 0.06
        wz = cam_pos[2] + rd_z * t - 0.05
        qx = max(abs(wx) - (TW + 0.06), 0.0)
        qz = max(abs(wz) - (TD + 0.05), 0.0)
        dist = math.sqrt(qx * qx + qz * qz)
        core = math.exp(-(dist * dist) / 0.015) * 0.25
        pen = math.exp(-(dist * dist) / 0.14) * 0.12
        sh = 1.0 - (core + pen)
        i = base + x * 3
        buf[i] = int(buf[i] * sh)
        buf[i + 1] = int(buf[i + 1] * sh)
        buf[i + 2] = int(buf[i + 2] * sh)

def perimeter_point_and_normal(s):
    sx = TW - R_CORNER
    sz = TD - R_CORNER
    lx = 2.0 * sx
    lz = 2.0 * sz
    la = 0.5 * math.pi * R_CORNER
    total = 2.0 * (lx + lz) + 4.0 * la
    d = (s % 1.0) * total

    def arc(cx, cz, a0, t_len):
        a = a0 + t_len / R_CORNER
        nx, nz = math.cos(a), math.sin(a)
        return (cx + R_CORNER * nx, cz + R_CORNER * nz), (nx, nz), 1.0

    if d < lx:
        return (-sx + d, TD), (0.0, 1.0), 0.0
    d -= lx
    if d < la:
        return arc(sx, sz, math.pi * 0.5, -d)
    d -= la
    if d < lz:
        return (TW, sz - d), (1.0, 0.0), 0.0
    d -= lz
    if d < la:
        return arc(sx, -sz, 0.0, -d)
    d -= la
    if d < lx:
        return (sx - d, -TD), (0.0, -1.0), 0.0
    d -= lx
    if d < la:
        return arc(-sx, -sz, -math.pi * 0.5, -d)
    d -= la
    if d < lz:
        return (-TW, -sz + d), (-1.0, 0.0), 0.0
    d -= lz
    return arc(-sx, sz, math.pi, -d)

sx = TW - R_CORNER
sz = TD - R_CORNER
lx, lz, la = 2.0 * sx, 2.0 * sz, 0.5 * math.pi * R_CORNER
tot = 2.0 * (lx + lz) + 4.0 * la
CORNERS = [
    (lx + 0.5 * la) / tot,
    (lx + la + lz + 0.5 * la) / tot,
    (2 * lx + 2 * la + lz + 0.5 * la) / tot,
    (2 * lx + 3 * la + 2 * lz + 0.5 * la) / tot,
]

def ring_dist(a, b):
    d = abs(a - b)
    return min(d, 1.0 - d)

def cloth_point(s, v):
    (ex, ez), (nx, nz), _ = perimeter_point_and_normal(s)
    rad_out = norm((ex, 0.0, ez))
    c_prox = max(math.exp(-((ring_dist(s, c)) ** 2) / 0.0022) for c in CORNERS)
    c_wide = max(math.exp(-((ring_dist(s, c)) ** 2) / 0.0075) for c in CORNERS)
    lip = 0.08
    if v < lip:
        kt = v / lip
        ang = kt * math.pi * 0.5
        y = TH - 0.024 * (1.0 - math.cos(ang))
        inset = 0.024 * (1.0 - math.sin(ang))
        return (ex - nx * inset, y, ez - nz * inset)
    tv = (v - lip) / (1.0 - lip)
    y = TH - 0.024 - tv * (TH - 0.024)
    if tv > 0.92:
        y = max(0.004, y)
    flare = 0.036 * (tv ** 1.35) + 0.015 * math.sin(tv * math.pi)
    c_pleat = c_prox * (0.145 * (tv ** 1.15) * (0.65 + 0.35 * math.sin(tv * 2.2)))
    side_ripple = c_wide * 0.040 * (tv ** 1.35) * math.cos(s * math.pi * 24.0)
    gentle_wave = 0.022 * (tv ** 1.25) * math.sin(s * math.pi * 14.0 + 0.6)
    gentle_wave += 0.010 * (tv ** 1.35) * math.cos(s * math.pi * 26.0 - 0.4)
    total_off = flare + side_ripple + gentle_wave
    dx = nx * (1.0 - 0.55 * c_prox) + rad_out[0] * (0.55 * c_prox)
    dz = nz * (1.0 - 0.55 * c_prox) + rad_out[2] * (0.55 * c_prox)
    dn = math.sqrt(dx * dx + dz * dz) or 1.0
    dx, dz = dx / dn, dz / dn
    return (ex + dx * (total_off + c_pleat), y, ez + dz * (total_off + c_pleat))

L_KEY = norm((-0.58, 0.72, 0.38))
L_FILL = norm((0.68, 0.38, 0.62))

def shade(n_vec, pos, is_top=False, fold_ao=1.0):
    n = norm(n_vec)
    d1 = max(0.0, (dot(n, L_KEY) + 0.42) / 1.42)
    d2 = max(0.0, (dot(n, L_FILL) + 0.30) / 1.30)
    h_ao = 1.0 if is_top else (0.86 + 0.14 * clamp01(pos[1] / TH))
    if not is_top and pos[1] < 0.07:
        h_ao *= 0.90 + 0.10 * (pos[1] / 0.07)
    if is_top:
        lum = 0.955 + 0.042 * d1
    else:
        lum = (0.48 + 0.40 * d1 + 0.14 * d2) * h_ao * fold_ao
    return (
        clamp01(lum * 0.986),
        clamp01(lum * 0.990),
        clamp01(lum * 1.000),
    )

def draw_tri(p0, p1, p2, c0, c1, c2):
    x0, y0, z0 = project(p0)
    x1, y1, z1 = project(p1)
    x2, y2, z2 = project(p2)
    denom = (y1 - y2)*(x0 - x2) + (x2 - x1)*(y0 - y2)
    if abs(denom) < 1e-4:
        return
    minx = max(0, int(min(x0, x1, x2)))
    maxx = min(W - 1, int(max(x0, x1, x2)) + 1)
    miny = max(0, int(min(y0, y1, y2)))
    maxy = min(H - 1, int(max(y0, y1, y2)) + 1)
    inv_d = 1.0 / denom
    for y in range(miny, maxy + 1):
        py = y + 0.5
        for x in range(minx, maxx + 1):
            px = x + 0.5
            w0 = ((y1 - y2)*(px - x2) + (x2 - x1)*(py - y2)) * inv_d
            w1 = ((y2 - y0)*(px - x2) + (x0 - x2)*(py - y2)) * inv_d
            w2 = 1.0 - w0 - w1
            if w0 >= -1e-4 and w1 >= -1e-4 and w2 >= -1e-4:
                z = w0 * z0 + w1 * z1 + w2 * z2
                idx = y * W + x
                if z < z_buf[idx]:
                    z_buf[idx] = z
                    i = idx * 3
                    buf[i] = int(clamp01(w0 * c0[0] + w1 * c1[0] + w2 * c2[0]) * 255)
                    buf[i + 1] = int(clamp01(w0 * c0[1] + w1 * c1[1] + w2 * c2[1]) * 255)
                    buf[i + 2] = int(clamp01(w0 * c0[2] + w1 * c1[2] + w2 * c2[2]) * 255)

NS, NV = 240, 36
ring = [[cloth_point(i / NS, j / NV) for j in range(NV + 1)] for i in range(NS)]
r_cols = [[None] * (NV + 1) for _ in range(NS)]

for i in range(NS):
    im = (i - 1) % NS
    ip = (i + 1) % NS
    for j in range(NV + 1):
        p = ring[i][j]
        du = sub(ring[ip][j], ring[im][j])
        dv = sub(ring[i][min(NV, j + 1)], ring[i][max(0, j - 1)])
        n = cross(du, dv)
        out_ref = (p[0], 0.15 if j < 4 else 0.0, p[2])
        if dot(n, out_ref) < 0:
            n = (-n[0], -n[1], -n[2])
        fold_ao = 1.0
        if j > 4:
            p_avg_x = 0.5 * (ring[im][j][0] + ring[ip][j][0])
            p_avg_z = 0.5 * (ring[im][j][2] + ring[ip][j][2])
            d_rad = (p[0] - p_avg_x) * p[0] + (p[2] - p_avg_z) * p[2]
            if d_rad < 0:
                fold_ao = max(0.84, 1.0 + d_rad * 22.0)
        r_cols[i][j] = shade(n, p, is_top=(j == 0), fold_ao=fold_ao)

for i in range(NS):
    ip = (i + 1) % NS
    for j in range(NV):
        draw_tri(ring[i][j], ring[ip][j], ring[ip][j + 1],
                 r_cols[i][j], r_cols[ip][j], r_cols[ip][j + 1])
        draw_tri(ring[i][j], ring[ip][j + 1], ring[i][j + 1],
                 r_cols[i][j], r_cols[ip][j + 1], r_cols[i][j + 1])

center_top = (0.0, TH + 0.002, 0.0)
center_col = shade((0.0, 1.0, 0.0), center_top, is_top=True)
for i in range(NS):
    ip = (i + 1) % NS
    draw_tri(center_top, ring[i][0], ring[ip][0],
             center_col, r_cols[i][0], r_cols[ip][0])

with tempfile.NamedTemporaryFile(suffix=".ppm", delete=False) as f:
    ppm_path = Path(f.name)
    f.write(f"P6\n{W} {H}\n255\n".encode("ascii"))
    f.write(buf)

try:
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(ppm_path),
        "-vf", "scale=480:480:flags=lanczos",
        "-c:v", "libaom-av1", "-crf", "32", "-still-picture", "1", "-frames:v", "1",
        str(OUT_AVIF),
    ], check=True)
finally:
    ppm_path.unlink(missing_ok=True)

print(f"OK: {OUT_AVIF} ({OUT_AVIF.stat().st_size} bajtow)")