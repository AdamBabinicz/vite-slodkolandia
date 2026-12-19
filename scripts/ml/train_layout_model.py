import inspect
import json
import math
import random
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
import torch
import torch.nn as nn
import torch.nn.functional as F

SEED = 42
random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)

ROOT = Path(__file__).resolve().parent.parent.parent
OUT_DIR = ROOT / "client" / "public" / "models"
OUT_DIR.mkdir(parents=True, exist_ok=True)
ONNX_PATH = OUT_DIR / "layout_model.onnx"
META_PATH = OUT_DIR / "layout_model.meta.json"

MAX_SLOTS = 12
SLOT_FEAT_DIM = 14
X_MIN, X_SPAN = 0.08, 0.84
Y_MIN, Y_SPAN = 0.22, 0.66

# 1:1 z client/src/data/configuratorAssets.ts (obiekty placedOnCanvas=true)
CATALOG = [
    {"id": "namioty-imprezowe", "cat": "tent", "w": 6.0, "d": 6.0, "h": 3.0, "m": 0.5, "max_q": 2, "venue": "outdoor"},
    {"id": "namioty-imprezowe-opt-2", "cat": "tent", "w": 6.0, "d": 10.0, "h": 3.5, "m": 0.5, "max_q": 2, "venue": "outdoor"},
    {"id": "stoly-krzesla-obrusy-item-0", "cat": "furniture", "w": 1.8, "d": 0.75, "h": 0.75, "m": 0.4, "max_q": 4, "venue": "any"},
    {"id": "dmuchane-atrakcje", "cat": "inflatable", "w": 6.0, "d": 5.0, "h": 4.5, "m": 1.0, "max_q": 2, "venue": "outdoor"},
    {"id": "wata-cukrowa", "cat": "food", "w": 1.5, "d": 1.0, "h": 1.4, "m": 0.5, "max_q": 2, "venue": "any"},
    {"id": "popcorn", "cat": "food", "w": 1.5, "d": 1.0, "h": 1.6, "m": 0.5, "max_q": 2, "venue": "any"},
    {"id": "fontanna-czekoladowa", "cat": "food", "w": 1.8, "d": 1.0, "h": 1.5, "m": 0.4, "max_q": 2, "venue": "indoor"},
]

CAT_INDEX = {"tent": 0, "inflatable": 1, "furniture": 2, "food": 3}


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def smart_teacher_layout(items: list[dict], tw: float, td: float, scene: str):
    """Generuje czytelny, bezkolizyjny układ z przesunięciem przodu względem tyłu."""
    n = len(items)
    coords = np.zeros((MAX_SLOTS, 2), dtype=np.float32)

    if scene == "indoor":
        gap = 0.7
        total_w = sum(it["w"] for it in items) + gap * max(0, n - 1)
        fit = min(1.0, (tw * 0.80) / max(1e-3, total_w))
        cursor = -0.5 * total_w * fit
        for i, it in enumerate(items):
            cx = cursor + 0.5 * it["w"] * fit
            cursor += (it["w"] + gap) * fit
            half_w = min(0.25, 0.5 * it["w"] / tw)
            coords[i, 0] = clamp(0.5 + cx / tw, X_MIN + half_w, X_MIN + X_SPAN - half_w)
            coords[i, 1] = 0.80
        return coords

    back = [i for i, it in enumerate(items) if it["cat"] in ("tent", "inflatable")]
    front = [i for i, it in enumerate(items) if it["cat"] not in ("tent", "inflatable")]

    def place_row(idxs: list[int], y_base: float, min_gap: float, max_frac: float):
        if not idxs:
            return []
        total_w = sum(items[i]["w"] + items[i]["m"] for i in idxs) + min_gap * max(0, len(idxs) - 1)
        fit = min(1.0, (tw * max_frac) / max(1e-3, total_w))
        cursor = -0.5 * total_w * fit
        centers = []
        for i in idxs:
            span = items[i]["w"] + items[i]["m"]
            cx_m = cursor + 0.5 * span * fit
            cursor += (span + min_gap) * fit
            half_w = min(0.28, 0.5 * span / tw)
            xn = clamp(0.5 + cx_m / tw, X_MIN + half_w, X_MIN + X_SPAN - half_w)
            coords[i, 0] = xn
            coords[i, 1] = y_base
            centers.append(xn)
        return centers

    # Namiot po lewej / w centrum, dmuchaniec z większym dystansem
    back.sort(key=lambda i: (0 if items[i]["cat"] == "tent" else 1, -items[i]["w"]))
    front.sort(key=lambda i: (0 if items[i]["cat"] == "furniture" else 1, items[i]["id"]))

    back_centers = place_row(back, 0.34 if td >= 12 else 0.38, 1.0, 0.82)
    y_front = 0.74 if back else 0.60
    front_centers = place_row(front, y_front, 0.9, 0.80)

    # Lekkie odsunięcie gastronomii od dmuchańca i minimalne mijanie osi
    if back and front:
        infl_xs = [coords[i, 0] for i in back if items[i]["cat"] == "inflatable"]
        for i in front:
            if items[i]["cat"] == "food" and infl_xs:
                # Jeśli stoisko jest dokładnie na osi dmuchańca, przesuń je lekko w stronę środka/przeciwną
                nearest = min(infl_xs, key=lambda bx: abs(bx - coords[i, 0]))
                if abs(coords[i, 0] - nearest) < 0.08:
                    shift = -0.09 if nearest >= 0.5 else 0.09
                    coords[i, 0] = clamp(coords[i, 0] + shift, 0.12, 0.88)
        # Rozsunąć ewentualne kolizje w pierwszym rzędzie po przesunięciu
        if len(front) >= 2:
            front_sorted = sorted(front, key=lambda i: coords[i, 0])
            for a, b in zip(front_sorted, front_sorted[1:]):
                req = 0.5 * (items[a]["w"] + items[a]["m"] + items[b]["w"] + items[b]["m"]) / tw + 0.03
                if coords[b, 0] - coords[a, 0] < req:
                    mid = 0.5 * (coords[a, 0] + coords[b, 0])
                    coords[a, 0] = clamp(mid - 0.5 * req, 0.10, 0.90)
                    coords[b, 0] = clamp(mid + 0.5 * req, 0.10, 0.90)
    _ = (back_centers, front_centers)
    return coords


def encode_scenario(items: list[dict], tw: float, td: float, scene: str) -> np.ndarray:
    feat = np.zeros((MAX_SLOTS, SLOT_FEAT_DIM), dtype=np.float32)
    def band_of(it: dict) -> str:
        if scene == "indoor":
            return "front"
        return "back" if it["cat"] in ("tent", "inflatable") else "front"
    band_counts: dict[str, int] = {}
    for it in items[:MAX_SLOTS]:
        b = band_of(it)
        band_counts[b] = band_counts.get(b, 0) + 1
    band_seen: dict[str, int] = {}

    for i, it in enumerate(items[:MAX_SLOTS]):
        c = it["cat"]
        b = band_of(it)
        r = band_seen.get(b, 0)
        band_seen[b] = r + 1
        rank = r / max(1, band_counts[b] - 1) if band_counts[b] > 1 else 0.5

        feat[i, 0] = 1.0
        feat[i, 1] = clamp(tw / 40.0, 0.0, 1.0)
        feat[i, 2] = clamp(td / 30.0, 0.0, 1.0)
        feat[i, 3] = clamp(it["w"] / tw, 0.0, 1.0)
        feat[i, 4] = clamp(it["d"] / td, 0.0, 1.0)
        feat[i, 5] = clamp(it["h"] / 5.0, 0.0, 1.0)
        feat[i, 6] = clamp(it["m"] / tw, 0.0, 1.0)
        feat[i, 7 + CAT_INDEX[c]] = 1.0
        feat[i, 11] = 1.0 if scene == "outdoor" else 0.0
        feat[i, 12] = 1.0 if scene == "indoor" else 0.0
        feat[i, 13] = rank
    return feat


def sample_scenario():
    is_indoor = random.random() < 0.16
    if is_indoor:
        tw = random.uniform(4.5, 16.0)
        td = random.uniform(4.0, 14.0)
        items = [CATALOG[6]] * random.choice([1, 1, 2])
        if random.random() < 0.45:
            items += [CATALOG[2]] * random.choice([1, 2])
        scene = "indoor"
    else:
        tw = random.uniform(8.0, 38.0)
        td = random.uniform(6.0, 26.0)
        items = []
        # Co najmniej 1 duży lub mały obiekt plenerowy
        if random.random() < 0.72:
            t_choice = random.choice([CATALOG[0], CATALOG[1]])
            items += [t_choice] * random.choice([1, 1, 1, 2])
        if random.random() < 0.75:
            items += [CATALOG[3]] * random.choice([1, 1, 2])
        if not any(it["cat"] == "tent" for it in items) and random.random() < 0.6:
            items += [CATALOG[2]] * random.randint(1, 3)
        if random.random() < 0.68:
            items += [CATALOG[4]] * random.choice([1, 2])
        if random.random() < 0.60:
            items += [CATALOG[5]] * random.choice([1, 2])
        if not items:
            items = [CATALOG[0], CATALOG[4]]
        scene = "outdoor"

    items = sorted(items, key=lambda it: (CAT_INDEX[it["cat"]], -it["w"], it["id"]))[:MAX_SLOTS]
    feat = encode_scenario(items, tw, td, scene)
    target = smart_teacher_layout(items, tw, td, scene)
    # Metadane w metrach (znormalizowane pod funkcję straty)
    half_w = np.zeros(MAX_SLOTS, dtype=np.float32)
    half_d = np.zeros(MAX_SLOTS, dtype=np.float32)
    is_back = np.zeros(MAX_SLOTS, dtype=np.float32)
    is_food = np.zeros(MAX_SLOTS, dtype=np.float32)
    is_infl = np.zeros(MAX_SLOTS, dtype=np.float32)
    for i, it in enumerate(items):
        half_w[i] = 0.5 * (it["w"] + it["m"]) / tw
        half_d[i] = 0.5 * (it["d"] + it["m"]) / td
        is_back[i] = 1.0 if it["cat"] in ("tent", "inflatable") else 0.0
        is_food[i] = 1.0 if it["cat"] == "food" else 0.0
        is_infl[i] = 1.0 if it["cat"] == "inflatable" else 0.0
    return feat, target, half_w, half_d, is_back, is_food, is_infl


def build_dataset(n: int):
    feats, targs, hws, hds, backs, foods, infls = [], [], [], [], [], [], []
    for _ in range(n):
        f, t, hw, hd, b, fo, inf = sample_scenario()
        feats.append(f)
        targs.append(t)
        hws.append(hw)
        hds.append(hd)
        backs.append(b)
        foods.append(fo)
        infls.append(inf)
    return (
        torch.from_numpy(np.stack(feats)),
        torch.from_numpy(np.stack(targs)),
        torch.from_numpy(np.stack(hws)),
        torch.from_numpy(np.stack(hds)),
        torch.from_numpy(np.stack(backs)),
        torch.from_numpy(np.stack(foods)),
        torch.from_numpy(np.stack(infls)),
    )


class ContextBlock(nn.Module):
    def __init__(self, dim: int):
        super().__init__()
        self.fc1 = nn.Linear(dim * 3, dim)
        self.fc2 = nn.Linear(dim, dim)

    def forward(self, h: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        h_m = h * mask
        denom = mask.sum(dim=1, keepdim=True).clamp(min=1.0)
        mean_ctx = (h_m.sum(dim=1, keepdim=True) / denom).expand_as(h_m)
        max_ctx = (h_m - (1.0 - mask) * 1e4).max(dim=1, keepdim=True).values.expand_as(h_m)
        z = torch.cat([h_m, mean_ctx, max_ctx], dim=-1)
        out = F.relu(self.fc1(z))
        out = F.relu(self.fc2(out))
        return (h_m + out) * mask


class LayoutNet(nn.Module):
    def __init__(self, in_dim: int = SLOT_FEAT_DIM, dim: int = 64):
        super().__init__()
        self.enc = nn.Sequential(
            nn.Linear(in_dim, dim),
            nn.ReLU(),
            nn.Linear(dim, dim),
            nn.ReLU(),
        )
        self.ctx1 = ContextBlock(dim)
        self.ctx2 = ContextBlock(dim)
        self.head = nn.Linear(dim, 2)

    def forward(self, features: torch.Tensor) -> torch.Tensor:
        mask = features[:, :, 0:1]
        h = self.enc(features) * mask
        h = self.ctx1(h, mask)
        h = self.ctx2(h, mask)
        raw = torch.sigmoid(self.head(h))
        x_norm = X_MIN + raw[:, :, 0:1] * X_SPAN
        y_norm = Y_MIN + raw[:, :, 1:2] * Y_SPAN
        return torch.cat([x_norm, y_norm], dim=-1) * mask


def compute_loss(pred, targ, features, hw, hd, is_back, is_food, is_infl):
    mask = features[:, :, 0]
    mask_sum = mask.sum().clamp(min=1.0)

    # 1. Dopasowanie do nauczyciela
    diff = (pred - targ) * mask.unsqueeze(-1)
    loss_mse = (diff * diff).sum() / (mask_sum * 2.0)

    # 2. Kolizje (para aktywnych obiektów w obrębie jednego rzędu / powierzchni)
    px = pred[:, :, 0]
    py = pred[:, :, 1]
    dx = (px.unsqueeze(2) - px.unsqueeze(1)).abs()
    dy = (py.unsqueeze(2) - py.unsqueeze(1)).abs()
    req_x = hw.unsqueeze(2) + hw.unsqueeze(1) + 0.015
    req_y = (hd.unsqueeze(2) + hd.unsqueeze(1)) * 0.65 + 0.04
    pair_mask = (mask.unsqueeze(2) * mask.unsqueeze(1))
    tri = torch.triu(torch.ones(MAX_SLOTS, MAX_SLOTS, device=pred.device), diagonal=1).unsqueeze(0)
    pm = pair_mask * tri

    ox = F.relu(req_x - dx)
    oy = F.relu(req_y - dy)
    loss_overlap = (ox * oy * pm).sum() / pm.sum().clamp(min=1.0)

    # 3. Granice kadru z uwzględnieniem połowy szerokości obiektu
    lo_x = (0.06 + hw).clamp(max=0.45)
    hi_x = (0.94 - hw).clamp(min=0.55)
    viol_x = F.relu(lo_x - px) + F.relu(px - hi_x)
    loss_bounds = (viol_x * mask).sum() / mask_sum

    # 4. Hierarchia głębokości: namioty/dmuchańce za gastronomią/stołami
    is_front = (1.0 - is_back) * mask
    pair_bf = is_back.unsqueeze(2) * is_front.unsqueeze(1)
    loss_depth = (F.relu(py.unsqueeze(2) - py.unsqueeze(1) + 0.22) * pair_bf).sum() / pair_bf.sum().clamp(min=1.0)

    # 5. Strefa komfortu: jedzenie z daleka od osi dmuchańca (poziomo)
    pair_fi = is_food.unsqueeze(2) * is_infl.unsqueeze(1)
    loss_food_gap = (F.relu(0.10 - dx) * pair_fi).sum() / pair_fi.sum().clamp(min=1.0)

    return loss_mse + 12.0 * loss_overlap + 4.0 * loss_bounds + 0.35 * loss_depth + 0.10 * loss_food_gap


def evaluate(pred: np.ndarray, feats: np.ndarray, hws: np.ndarray, hds: np.ndarray, backs: np.ndarray):
    n = feats.shape[0]
    collision_free = 0
    bound_viol = []
    depth_ok = []
    for k in range(n):
        active = np.where(feats[k, :, 0] > 0.5)[0]
        has_col = False
        for a_idx in range(len(active)):
            i = active[a_idx]
            lo = min(0.45, 0.06 + hws[k, i])
            hi = max(0.55, 0.94 - hws[k, i])
            bound_viol.append(max(0.0, lo - pred[k, i, 0]) + max(0.0, pred[k, i, 0] - hi))
            for b_idx in range(a_idx + 1, len(active)):
                j = active[b_idx]
                same_band = abs(pred[k, i, 1] - pred[k, j, 1]) < max(0.12, (hds[k, i] + hds[k, j]) * 0.55)
                if same_band and abs(pred[k, i, 0] - pred[k, j, 0]) < (hws[k, i] + hws[k, j]) * 0.85:
                    has_col = True
                if backs[k, i] > 0.5 and backs[k, j] < 0.5:
                    depth_ok.append(1.0 if pred[k, i, 1] < pred[k, j, 1] - 0.10 else 0.0)
                elif backs[k, j] > 0.5 and backs[k, i] < 0.5:
                    depth_ok.append(1.0 if pred[k, j, 1] < pred[k, i, 1] - 0.10 else 0.0)
        if not has_col:
            collision_free += 1
    feasible = 0
    feasible_ok = 0
    for k in range(n):
        active = np.where(feats[k, :, 0] > 0.5)[0]
        back_w = sum(2.0 * hws[k, i] for i in active if backs[k, i] > 0.5)
        front_w = sum(2.0 * hws[k, i] for i in active if backs[k, i] < 0.5)
        if back_w <= 0.92 and front_w <= 0.92:
            feasible += 1
            has_c = False
            for ai in range(len(active)):
                i = active[ai]
                for bi in range(ai + 1, len(active)):
                    j = active[bi]
                    sb = abs(pred[k, i, 1] - pred[k, j, 1]) < max(0.12, (hds[k, i] + hds[k, j]) * 0.55)
                    if sb and abs(pred[k, i, 0] - pred[k, j, 0]) < (hws[k, i] + hws[k, j]) * 0.85:
                        has_c = True
            if not has_c:
                feasible_ok += 1
    return {
        "collision_free_pct": round(100.0 * collision_free / n, 2),
        "collision_free_feasible_pct": round(100.0 * feasible_ok / max(1, feasible), 2),
        "feasible_count": int(feasible),
        "mean_boundary_violation": round(float(np.mean(bound_viol)), 5),
        "depth_hierarchy_pct": round(100.0 * float(np.mean(depth_ok)), 2) if depth_ok else 100.0,
    }


def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Device: {device}")

    train_data = build_dataset(24000)
    val_data = build_dataset(1000)

    train_tensors = [t.to(device) for t in train_data]
    val_feats_np, _, val_hws_np, val_hds_np, val_backs_np, _, _ = [t.numpy() for t in val_data]

    model = LayoutNet().to(device)
    params = sum(p.numel() for p in model.parameters())
    print(f"Params: {params}")

    opt = torch.optim.AdamW(model.parameters(), lr=2.5e-3, weight_decay=1e-4)
    epochs = 45
    batch_size = 256
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=epochs)

    n_train = train_tensors[0].shape[0]
    for epoch in range(1, epochs + 1):
        model.train()
        perm = torch.randperm(n_train, device=device)
        total_loss = 0.0
        steps = 0
        for s in range(0, n_train, batch_size):
            idx = perm[s:s + batch_size]
            f, targ, hw, hd, b, fo, inf = [t[idx] for t in train_tensors]
            opt.zero_grad()
            pred = model(f)
            loss = compute_loss(pred, targ, f, hw, hd, b, fo, inf)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step()
            total_loss += float(loss.item())
            steps += 1
        scheduler.step()
        if epoch in (1, 7, 14, 21, epochs):
            print(f"Epoch {epoch:02d}/{epochs} | loss={total_loss / steps:.5f}")

    model.eval()
    with torch.no_grad():
        val_pred_pt = model(val_data[0].to(device)).cpu().numpy()

    metrics = evaluate(val_pred_pt, val_feats_np, val_hws_np, val_hds_np, val_backs_np)
    print(f"Validation metrics: {metrics}")

    # Eksport do ONNX (batch dynamiczny lub 1)
    model_cpu = model.to("cpu").eval()
    dummy = torch.zeros(1, MAX_SLOTS, SLOT_FEAT_DIM, dtype=torch.float32)
    dummy[0, 0, 0] = 1.0
    export_kwargs = dict(
        input_names=["features"],
        output_names=["coords"],
        opset_version=17,
        dynamic_axes={"features": {0: "batch"}, "coords": {0: "batch"}},
    )
    if "dynamo" in inspect.signature(torch.onnx.export).parameters:
        export_kwargs["dynamo"] = False
    torch.onnx.export(model_cpu, dummy, str(ONNX_PATH), **export_kwargs)

    onnx.checker.check_model(onnx.load(str(ONNX_PATH)))

    sess = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
    max_diff = 0.0
    for k in range(32):
        sample = val_feats_np[k:k + 1]
        ort_out = sess.run(["coords"], {"features": sample})[0]
        diff = float(np.max(np.abs(ort_out - val_pred_pt[k:k + 1])))
        if diff > max_diff:
            max_diff = diff

    size_kb = round(ONNX_PATH.stat().st_size / 1024.0, 2)
    meta = {
        "schemaVersion": 1,
        "modelName": "slodkolandia-layout-v1",
        "opset": 17,
        "maxSlots": MAX_SLOTS,
        "slotFeatDim": SLOT_FEAT_DIM,
        "xMin": X_MIN,
        "xSpan": X_SPAN,
        "yMin": Y_MIN,
        "ySpan": Y_SPAN,
        "categories": CAT_INDEX,
        "params": params,
        "sizeKb": size_kb,
        "metrics": metrics,
        "pytorchOnnxMaxDiff": round(max_diff, 7),
    }
    META_PATH.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"OK: {ONNX_PATH} ({size_kb} KiB) | max_diff={max_diff:.7f}")


if __name__ == "__main__":
    main()