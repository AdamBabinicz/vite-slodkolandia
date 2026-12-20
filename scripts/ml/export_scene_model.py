from __future__ import annotations

import inspect
import json
import os
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import torch
import torch.nn as nn
import torch.nn.functional as F
from onnxruntime.quantization import (
    CalibrationDataReader,
    QuantFormat,
    QuantType,
    quantize_static,
)
from onnxruntime.quantization.shape_inference import quant_pre_process
from PIL import Image
from torchvision import models, transforms

ROOT = Path(__file__).resolve().parent.parent.parent
IMG_DIR = ROOT / "client" / "public" / "img"
OUT_DIR = ROOT / "client" / "public" / "models"
OUT_DIR.mkdir(parents=True, exist_ok=True)
ONNX_OUT = OUT_DIR / "scene_classifier.onnx"
META_OUT = OUT_DIR / "scene_classifier.meta.json"

CACHE_DIR = Path(tempfile.gettempdir()) / "slodkolandia_places365"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

URLS = {
    "weights": "http://places2.csail.mit.edu/models_places365/resnet18_places365.pth.tar",
    "io": "https://raw.githubusercontent.com/CSAILVision/places365/master/IO_places365.txt",
    "cats": "https://raw.githubusercontent.com/CSAILVision/places365/master/categories_places365.txt",
}

PREPROCESS = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])


def download_if_missing(url: str, dst: Path) -> Path:
    if dst.exists() and dst.stat().st_size > 1000:
        print(f"Cache OK: {dst.name} ({dst.stat().st_size / (1024*1024):.2f} MB)")
        return dst
    print(f"Pobieram: {url} ...")
    urllib.request.urlretrieve(url, str(dst))
    print(f"Pobrano: {dst.name} ({dst.stat().st_size / (1024*1024):.2f} MB)")
    return dst


def load_io_masks(io_path: Path) -> tuple[np.ndarray, np.ndarray]:
    indoor = np.zeros(365, dtype=np.float32)
    outdoor = np.zeros(365, dtype=np.float32)
    lines = io_path.read_text(encoding="utf-8").strip().splitlines()
    for idx, line in enumerate(lines[:365]):
        parts = line.strip().split()
        label = int(parts[-1])
        # Places365: 1 = indoor, 2 = outdoor
        if label == 1:
            indoor[idx] = 1.0
        else:
            outdoor[idx] = 1.0
    print(f"Places365 IO split: indoor={int(indoor.sum())}, outdoor={int(outdoor.sum())}")
    return indoor, outdoor


class Places365IO(nn.Module):
    def __init__(self, backbone: nn.Module, indoor_mask: np.ndarray, outdoor_mask: np.ndarray):
        super().__init__()
        self.backbone = backbone
        # Macierz [365, 2]: kolumna 0 = indoor, kolumna 1 = outdoor
        proj = np.stack([indoor_mask, outdoor_mask], axis=1).astype(np.float32)
        self.register_buffer("io_proj", torch.from_numpy(proj))

    def forward(self, x: torch.Tensor):
        logits = self.backbone(x)
        scene_probs = F.softmax(logits, dim=1)
        io_probs = torch.matmul(scene_probs, self.io_proj)
        return io_probs, scene_probs


def load_image_tensor(fp: Path) -> np.ndarray | None:
    try:
        with Image.open(fp) as im:
            rgb = im.convert("RGB")
            t = PREPROCESS(rgb).unsqueeze(0).numpy().astype(np.float32)
            return t
    except Exception as e:
        print(f"Pomijam {fp.name}: {e}")
        return None


def collect_images(folders: list[str]) -> list[tuple[str, Path]]:
    items: list[tuple[str, Path]] = []
    exts = {".avif", ".jpg", ".jpeg", ".png", ".webp"}
    for fold in folders:
        d = IMG_DIR / fold
        if not d.exists():
            continue
        for fp in sorted(d.rglob("*")):
            if fp.is_file() and fp.suffix.lower() in exts:
                items.append((fold, fp))
    return items


class ImgCalibReader(CalibrationDataReader):
    def __init__(self, tensors: list[np.ndarray]):
        self._iter = iter([{"image": t} for t in tensors])

    def get_next(self):
        return next(self._iter, None)


def evaluate_model(sess: ort.InferenceSession, samples: list[tuple[str, np.ndarray]], tag: str):
    per_fold: dict[str, list[float]] = {}
    for fold, arr in samples:
        io_probs = sess.run(["io_probs"], {"image": arr})[0][0]
        p_in, p_out = float(io_probs[0]), float(io_probs[1])
        per_fold.setdefault(fold, []).append(p_out)
    print(f"=== Wynik {tag} (srednie p_outdoor) ===")
    for fold in sorted(per_fold):
        vals = per_fold[fold]
        pct_out = sum(1 for v in vals if v >= 0.5) * 100.0 / len(vals)
        print(f"  folder '{fold}' ({len(vals)} zdjec): avg_outdoor={np.mean(vals)*100:.1f}% | >=50% outdoor: {pct_out:.1f}%")


def main():
    w_path = download_if_missing(URLS["weights"], CACHE_DIR / "resnet18_places365.pth.tar")
    io_path = download_if_missing(URLS["io"], CACHE_DIR / "IO_places365.txt")
    cats_path = download_if_missing(URLS["cats"], CACHE_DIR / "categories_places365.txt")

    indoor_mask, outdoor_mask = load_io_masks(io_path)

    backbone = models.resnet18(num_classes=365)
    ckpt = torch.load(str(w_path), map_location="cpu", weights_only=False)
    state_dict = {k.replace("module.", ""): v for k, v in ckpt["state_dict"].items()}
    backbone.load_state_dict(state_dict, strict=True)
    backbone.eval()

    wrapped = Places365IO(backbone, indoor_mask, outdoor_mask).eval()

    fp32_onnx = CACHE_DIR / "scene_fp32.onnx"
    prep_onnx = CACHE_DIR / "scene_prep.onnx"

    dummy = torch.zeros(1, 3, 224, 224, dtype=torch.float32)
    export_kwargs = dict(
        input_names=["image"],
        output_names=["io_probs", "scene_probs"],
        opset_version=17,
        dynamic_axes={
            "image": {0: "batch"},
            "io_probs": {0: "batch"},
            "scene_probs": {0: "batch"},
        },
    )
    if "dynamo" in inspect.signature(torch.onnx.export).parameters:
        export_kwargs["dynamo"] = False
    torch.onnx.export(wrapped, dummy, str(fp32_onnx), **export_kwargs)
    onnx.checker.check_model(onnx.load(str(fp32_onnx)))
    print(f"FP32 ONNX: {fp32_onnx.stat().st_size / (1024*1024):.2f} MB")

    # Przygotowanie zdjec do kalibracji i oceny
    all_imgs = collect_images(["d", "n", "f", "p", "w"])
    loaded: list[tuple[str, np.ndarray]] = []
    for fold, fp in all_imgs:
        arr = load_image_tensor(fp)
        if arr is not None:
            loaded.append((fold, arr))
    print(f"Zaladowano realnych zdjec do kalibracji/testu: {len(loaded)}")
    if len(loaded) < 10:
        raise RuntimeError("Za malo zaladowanych zdjec do kalibracji INT8!")

    quant_pre_process(str(fp32_onnx), str(prep_onnx))
    quantize_static(
        model_input=str(prep_onnx),
        model_output=str(ONNX_OUT),
        calibration_data_reader=ImgCalibReader([a for _, a in loaded]),
        quant_format=QuantFormat.QOperator,
        activation_type=QuantType.QUInt8,
        weight_type=QuantType.QInt8,
    )
    onnx.checker.check_model(onnx.load(str(ONNX_OUT)))
    size_mb = ONNX_OUT.stat().st_size / (1024 * 1024)
    print(f"INT8 ONNX: {ONNX_OUT} ({size_mb:.2f} MB)")

    sess_fp32 = ort.InferenceSession(str(fp32_onnx), providers=["CPUExecutionProvider"])
    sess_int8 = ort.InferenceSession(str(ONNX_OUT), providers=["CPUExecutionProvider"])
    evaluate_model(sess_fp32, loaded, "FP32")
    evaluate_model(sess_int8, loaded, "INT8")

    diffs = []
    for _, arr in loaded[:20]:
        o32 = sess_fp32.run(["io_probs"], {"image": arr})[0]
        o8 = sess_int8.run(["io_probs"], {"image": arr})[0]
        diffs.append(float(np.max(np.abs(o32 - o8))))
    max_diff = float(np.max(diffs))
    mean_diff = float(np.mean(diffs))
    print(f"FP32 vs INT8 io_probs diff: mean={mean_diff:.4f}, max={max_diff:.4f}")

    # Krotka lista etykiet 365 (do diagnostyki)
    meta = {
        "schemaVersion": 1,
        "modelName": "places365-resnet18-io-int8",
        "source": "MIT CSAIL Places365 ResNet18 (1.8M photos)",
        "quantization": "static-INT8 (QUInt8 act / QInt8 weight)",
        "inputName": "image",
        "inputSize": 224,
        "mean": [0.485, 0.456, 0.406],
        "std": [0.229, 0.224, 0.225],
        "outputs": ["io_probs", "scene_probs"],
        "ioOrder": ["indoor", "outdoor"],
        "sizeMb": round(size_mb, 2),
        "fp32Int8MeanDiff": round(mean_diff, 4),
        "fp32Int8MaxDiff": round(max_diff, 4),
    }
    META_OUT.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"OK: {META_OUT}")


if __name__ == "__main__":
    main()
