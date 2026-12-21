import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "client" / "public"
OUT_DIR = ROOT / "img" / "konfigurator" / "thumb"
OUT_DIR.mkdir(parents=True, exist_ok=True)

ITEMS = {
    "namiot-6x6.avif": "img/n/1.avif",
    "namiot-6x10.avif": "img/n/32.avif",
    "stol.avif": "img/s/3.avif",
    "krzeslo.avif": "img/s/19.avif",
    "obrus.avif": "img/s/obrus.avif",
    "ogrzewanie.avif": "img/s/ogrzewanie.avif",
    "dmuchaniec.avif": "img/d/1.avif",
    "wata.avif": "img/w/11-.avif",
    "popcorn.avif": "img/p/1.avif",
    "fontanna.avif": "img/f/1.avif",
}

total_src = 0
total_out = 0
for out_name, src_rel in ITEMS.items():
    src = ROOT / src_rel
    dst = OUT_DIR / out_name
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(src),
        "-vf", ("scale=192:192:force_original_aspect_ratio=decrease,pad=192:192:(ow-iw)/2:(oh-ih)/2:color=#e8edf2" if out_name == "ogrzewanie.avif" else "scale=192:192:force_original_aspect_ratio=increase,crop=192:192"),
        "-c:v", "libaom-av1", "-crf", "36", "-still-picture", "1", "-frames:v", "1",
        str(dst),
    ], check=True)
    s_b, d_b = src.stat().st_size, dst.stat().st_size
    total_src += s_b
    total_out += d_b
    print(f"{out_name:18} {s_b/1024:6.1f} KiB -> {d_b/1024:5.1f} KiB")

print(f"RAZEM: {total_src/1024:.1f} KiB -> {total_out/1024:.1f} KiB (oszczednosc {(total_src-total_out)/1024:.1f} KiB)")