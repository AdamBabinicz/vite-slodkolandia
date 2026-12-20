import base64
import re
import subprocess
import tempfile
from pathlib import Path

FAV = Path(__file__).resolve().parent.parent / "client" / "public" / "favicon.svg"
svg = FAV.read_text(encoding="utf-8")
old_size = FAV.stat().st_size

m = re.search(r'href="data:image/png;base64,([^"]+)"', svg)
if not m:
    raise SystemExit("BRAK: nie znaleziono osadzonego PNG w favicon.svg")

raw_png = base64.b64decode(m.group(1))
with tempfile.TemporaryDirectory() as tmp:
    src = Path(tmp) / "in.png"
    dst = Path(tmp) / "out.png"
    src.write_bytes(raw_png)
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(src),
        "-vf", "scale=96:-1:flags=lanczos",
        "-compression_level", "9",
        str(dst),
    ], check=True)
    new_b64 = base64.b64encode(dst.read_bytes()).decode("ascii")

new_svg = svg[:m.start(1)] + new_b64 + svg[m.end(1):]
if len(new_svg.encode("utf-8")) < old_size:
    FAV.write_text(new_svg, encoding="utf-8")
    new_size = FAV.stat().st_size
    print(f"OK: {old_size/1024:.1f} KiB -> {new_size/1024:.1f} KiB (-{(old_size-new_size)/1024:.1f} KiB)")
else:
    print(f"KEEP: {old_size/1024:.1f} KiB (nowy nie byl mniejszy)")