import os
import sys
import urllib.request
from pathlib import Path
import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageDraw

MODEL_URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx"
CACHE_DIR = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "sweetland-ml"
MODEL_PATH = CACHE_DIR / "isnet-general-use.onnx"
PREVIEW_PATH = CACHE_DIR / "cutouts_preview.png"

ROOT = Path(sys.argv[1])
IMG_DIR = ROOT / "client" / "public" / "img"
OUT_DIR = IMG_DIR / "konfigurator"

TARGETS = [
    ("namiot-6x6.webp", "n/18.avif"),
    ("namiot-6x10.webp", "n/2.avif"),
    ("stol.webp", "s/3.avif"),
    ("krzeslo.webp", "s/19.avif"),
    ("dmuchaniec.webp", "d/3.avif"),
    ("wata.webp", "w/p2.avif"),
    ("popcorn.webp", "p/p2.avif"),
    ("fontanna.webp", "f/4.avif"),
]

def ensure_model() -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if MODEL_PATH.exists() and MODEL_PATH.stat().st_size > 100_000_000:
        return MODEL_PATH
    print(f"Pobieram {MODEL_URL} -> {MODEL_PATH} ...")
    req = urllib.request.Request(MODEL_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req) as resp, open(MODEL_PATH, "wb") as f:
        total = int(resp.headers.get("Content-Length", 0))
        done = 0
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            f.write(chunk)
            done += len(chunk)
            if total:
                pct = done * 100 // total
                print(f"\r  {done / 1e6:.1f} / {total / 1e6:.1f} MB ({pct}%)", end="", flush=True)
    print("\nGotowe.")
    return MODEL_PATH

def remove_bg(sess: ort.InferenceSession, img: Image.Image) -> Image.Image:
    rgb_orig = img.convert("RGB")
    w, h = rgb_orig.size
    inp_size = 1024
    arr = np.asarray(rgb_orig.resize((inp_size, inp_size), Image.BILINEAR), dtype=np.float32)
    mx = max(float(arr.max()), 1e-6)
    inp = ((arr / mx) - 0.5).transpose(2, 0, 1)[None, ...]
    inp_name = sess.get_inputs()[0].name
    pred = sess.run(None, {inp_name: inp})[0].squeeze().astype(np.float32)
    pmin, pmax = float(pred.min()), float(pred.max())
    if pmax - pmin > 1e-6:
        pred = (pred - pmin) / (pmax - pmin)
    else:
        pred = np.zeros_like(pred)
    alpha = cv2.resize(pred, (w, h), interpolation=cv2.INTER_LINEAR)
    alpha = np.clip((alpha - 0.06) / 0.90, 0.0, 1.0)
    alpha_u8 = (alpha * 255.0).astype(np.uint8)
    alpha_u8 = cv2.GaussianBlur(alpha_u8, (3, 3), 0)
    rgba = np.dstack([np.asarray(rgb_orig, dtype=np.uint8), alpha_u8])
    ys, xs = np.where(alpha_u8 > 20)
    if len(xs) > 0 and len(ys) > 0:
        pad = 8
        x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad)
        y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad)
        rgba = rgba[y0:y1, x0:x1]
    out = Image.fromarray(rgba, mode="RGBA")
    if max(out.size) > 640:
        out.thumbnail((640, 640), Image.LANCZOS)
    return out

def make_checker(w: int, h: int, cell: int = 16) -> Image.Image:
    ys, xs = np.indices((h, w))
    grid = ((xs // cell) + (ys // cell)) % 2
    arr = np.where(grid[..., None] == 0, 232, 198).astype(np.uint8)
    arr = np.repeat(arr, 3, axis=2)
    return Image.fromarray(arr, mode="RGB")

def main():
    model_path = ensure_model()
    providers = [p for p in ["CUDAExecutionProvider", "CPUExecutionProvider"] if p in ort.get_available_providers()]
    print("ONNX providers:", providers)
    sess = ort.InferenceSession(str(model_path), providers=providers)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    cols, cell_w, cell_h, label_h = 4, 340, 320, 44
    rows = (len(TARGETS) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell_w, rows * (cell_h + label_h)), (24, 28, 36))
    draw = ImageDraw.Draw(sheet)

    for idx, (out_name, src_rel) in enumerate(TARGETS):
        src = IMG_DIR / src_rel
        dst = OUT_DIR / out_name
        if not src.exists():
            print(f"BRAK: {src}")
            continue
        im = Image.open(src)
        cut = remove_bg(sess, im)
        cut.save(dst, "WEBP", quality=84, method=6)
        a_arr = np.asarray(cut.split()[-1], dtype=np.float32) / 255.0
        cov = float((a_arr > 0.5).mean() * 100.0)
        kb = dst.stat().st_size / 1024.0
        print(f"OK {out_name:18s} <- {src_rel:10s} | {im.size} -> {cut.size} | alpha={cov:4.1f}% | {kb:5.1f} KB")

        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, r * (cell_h + label_h)
        bg = make_checker(cell_w - 8, cell_h - 8)
        thumb = cut.copy()
        thumb.thumbnail((cell_w - 24, cell_h - 24), Image.LANCZOS)
        tx = (bg.width - thumb.width) // 2
        ty = (bg.height - thumb.height) // 2
        bg.paste(thumb, (tx, ty), thumb)
        sheet.paste(bg, (x0 + 4, y0 + 4))
        draw.text((x0 + 10, y0 + cell_h + 6), f"{out_name} ({src_rel})", fill=(240, 245, 250))
        draw.text((x0 + 10, y0 + cell_h + 22), f"{cut.size[0]}x{cut.size[1]} | {kb:.1f} KB | fg {cov:.0f}%", fill=(160, 210, 185))

    sheet.save(PREVIEW_PATH, "PNG")
    print(f"\nPodglad zapisany: {PREVIEW_PATH}")

if __name__ == "__main__":
    main()