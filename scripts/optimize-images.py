import json, pathlib, subprocess, sys

IMG_DIR = pathlib.Path("client/public/img")
TARGETS = [
    ("d/1.avif", 38, None),
    ("w/11-.avif", 38, 800),
    ("n/32.avif", 36, None),
    ("p/1.avif", 38, None),
    ("f/1.avif", 38, 800),
]

def stream_count(path: pathlib.Path) -> int:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "stream=index", "-of", "json", str(path)],
        text=True,
    )
    return len(json.loads(out).get("streams", []))

for rel, crf, max_w in TARGETS:
    src = IMG_DIR / rel
    if not src.exists():
        print(f"SKIP (brak): {rel}")
        continue
    if stream_count(src) > 1:
        print(f"SKIP (alfa/wiele strumieni): {rel}")
        continue
    tmp = src.with_suffix(".opt.avif")
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(src)]
    if max_w:
        cmd += ["-vf", f"scale='min({max_w},iw)':-2"]
    cmd += ["-c:v", "libaom-av1", "-still-picture", "1", "-crf", str(crf), "-cpu-used", "4", "-pix_fmt", "yuv420p", str(tmp)]
    try:
        subprocess.run(cmd, check=True)
        old_b, new_b = src.stat().st_size, tmp.stat().st_size
        if new_b > 0 and new_b < old_b:
            tmp.replace(src)
            print(f"OK   {rel}: {old_b/1024:.1f} KiB -> {new_b/1024:.1f} KiB (-{(old_b-new_b)/1024:.1f} KiB)")
        else:
            tmp.unlink(missing_ok=True)
            print(f"KEEP {rel}: {old_b/1024:.1f} KiB (nowy byl {new_b/1024:.1f} KiB)")
    except Exception as exc:
        tmp.unlink(missing_ok=True)
        print(f"ERR  {rel}: {exc}", file=sys.stderr)
