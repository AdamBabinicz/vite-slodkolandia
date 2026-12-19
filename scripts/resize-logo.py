import json
import subprocess
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / "client" / "public" / "img" / "logo.avif"
TMP = SRC.with_suffix(".opt.avif")

def get_streams(path: Path):
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "stream=index,width,height,pix_fmt", "-of", "json", str(path)],
        text=True,
    )
    return json.loads(out).get("streams", [])

before = get_streams(SRC)
cmd = [
    "ffmpeg", "-y", "-v", "error",
    "-i", str(SRC),
    "-filter_complex",
    "[0:v:0]scale=140:140:flags=lanczos,format=yuv420p[rgb];"
    "[0:v:1]scale=140:140:flags=lanczos,format=gray[a]",
    "-map", "[rgb]", "-map", "[a]",
    "-c:v:0", "libaom-av1", "-still-picture:0", "1", "-crf:0", "32", "-cpu-used:0", "4", "-frames:v:0", "1",
    "-c:v:1", "libaom-av1", "-still-picture:1", "1", "-crf:1", "28", "-cpu-used:1", "4", "-frames:v:1", "1",
    str(TMP),
]
res = subprocess.run(cmd, capture_output=True, text=True)
if res.returncode != 0:
    TMP.unlink(missing_ok=True)
    raise SystemExit(f"KEEP (ffmpeg): {res.stderr.strip()}")

after = get_streams(TMP)
old_b, new_b = SRC.stat().st_size, TMP.stat().st_size
if len(after) >= 2 and after[1].get("pix_fmt") == "gray" and 0 < new_b < old_b:
    TMP.replace(SRC)
    print(f"OK: logo.avif {old_b} B -> {new_b} B | {after}")
else:
    TMP.unlink(missing_ok=True)
    print(f"KEEP: oryginal zachowany ({old_b} B), nowy={new_b} B, strumienie={after}")