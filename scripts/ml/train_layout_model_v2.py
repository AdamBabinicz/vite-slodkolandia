from __future__ import annotations

import inspect
import json
import math
import random
import time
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
if torch.cuda.is_available():
    torch.cuda.manual_seed_all(SEED)

ROOT = Path(__file__).resolve().parent.parent.parent
OUT_DIR = ROOT / "client" / "public" / "models"
OUT_DIR.mkdir(parents=True, exist_ok=True)
ONNX_PATH = OUT_DIR / "layout_model_v2.onnx"
META_PATH = OUT_DIR / "layout_model_v2.meta.json"

MAX_SLOTS = 16
SLOT_FEAT_DIM = 30
MAX_TERRAIN_M = 120.0
LOG_MAX_TERRAIN = math.log1p(MAX_TERRAIN_M)

CAT_INDEX = {"tent": 0, "inflatable": 1, "furniture": 2, "food": 3}
SCENE_INDEX = {"outdoor": 0, "indoor": 1, "mixed": 2}
STYLE_INDEX = {"family": 0, "compact": 1, "throughput": 2}

# 1:1 z client/src/data/configuratorAssets.ts (obiekty placedOnCanvas=true)
CATALOG = [
    {"id": "namioty-imprezowe", "cat": "tent", "w": 6.0, "d": 6.0, "h": 3.0, "m": 0.5, "rot": 0, "pwr": 0, "q": 0, "indoor": 0},
    {"id": "namioty-imprezowe-opt-2", "cat": "tent", "w": 6.0, "d": 10.0, "h": 3.5, "m": 0.5, "rot": 1, "pwr": 0, "q": 0, "indoor": 0},
    {"id": "stoly-krzesla-obrusy-item-0", "cat": "furniture", "w": 1.8, "d": 0.75, "h": 0.75, "m": 0.4, "rot": 1, "pwr": 0, "q": 0, "indoor": 0},
    {"id": "dmuchane-atrakcje", "cat": "inflatable", "w": 6.0, "d": 5.0, "h": 4.5, "m": 1.0, "rot": 1, "pwr": 1, "q": 0, "indoor": 0},
    {"id": "wata-cukrowa", "cat": "food", "w": 1.5, "d": 1.0, "h": 1.4, "m": 0.5, "rot": 1, "pwr": 1, "q": 1, "indoor": 0},
    {"id": "popcorn", "cat": "food", "w": 1.5, "d": 1.0, "h": 1.6, "m": 0.5, "rot": 1, "pwr": 1, "q": 1, "indoor": 0},
    {"id": "fontanna-czekoladowa", "cat": "food", "w": 1.8, "d": 1.0, "h": 1.5, "m": 0.4, "rot": 1, "pwr": 1, "q": 0, "indoor": 1},
]

ENTRANCE_PRESETS = [
    ("bottom", 0.5, 1.0),
    ("top", 0.5, 0.0),
    ("left", 0.0, 0.5),
    ("right", 1.0, 0.5),
]


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def sort_items(items: list[dict]) -> list[dict]:
    return sorted(items, key=lambda it: (CAT_INDEX[it["cat"]], -it["w"], it["id"]))[:MAX_SLOTS]


def teacher_layout(
    items: list[dict],
    tw: float,
    td: float,
    scene: str,
    style: str,
    ent_x: float,
    ent_y: float,
    pwr_x: float,
    pwr_y: float,
) -> tuple[np.ndarray, np.ndarray]:
    """Prosty stylo- i obroto-swiadomy nauczyciel na cieply start treningu."""
    coords = np.zeros((MAX_SLOTS, 2), dtype=np.float32)
    rots = np.zeros((MAX_SLOTS,), dtype=np.float32)
    n = len(items)
    if n == 0:
        return coords, rots

    gap_mult = {"family": 1.25, "compact": 0.65, "throughput": 1.05}[style]
    edge_pad = 0.35 if style == "compact" else 0.5

    # Decyzja o obrocie 90 st. dla szerokich / dlugich obiektow na waskim terenie
    eff_w = []
    eff_d = []
    for i, it in enumerate(items):
        w, d = it["w"], it["d"]
        r = 0.0
        if it["rot"] == 1:
            if it["id"] == "namioty-imprezowe-opt-2" and tw < 10.5 and td >= 11.0:
                r = 0.0
            elif it["id"] == "namioty-imprezowe-opt-2" and tw >= 11.5 and td < 10.8:
                r = 1.0
            elif it["cat"] == "tent" and (tw < d + 1.0 and td >= w + 1.0):
                r = 1.0
            elif it["cat"] == "inflatable" and tw < w + 1.5 and td >= w + 1.5:
                r = 1.0
        rots[i] = r
        eff_w.append(d if r > 0.5 else w)
        eff_d.append(w if r > 0.5 else d)

    # Uklad rzedowy dostosowany do strony wejscia
    if scene == "indoor":
        order = list(range(n))
        gap = max(0.35, 0.7 * gap_mult)
        total_w = sum(eff_w[i] for i in order) + gap * max(0, len(order) - 1)
        fit = min(1.0, max(0.2, (tw - 2 * edge_pad) / max(1e-3, total_w)))
        cursor = -0.5 * total_w * fit
        base_cy = clamp(0.55 if ent_y >= 0.5 else 0.45, 0.25, 0.75)
        for i in order:
            cx_m = clamp(0.5 * tw + cursor + 0.5 * eff_w[i] * fit, 0.5 * eff_w[i] + edge_pad, tw - 0.5 * eff_w[i] - edge_pad)
            fy_m = clamp(base_cy * td + 0.5 * eff_d[i], eff_d[i] + edge_pad, td - edge_pad)
            coords[i, 0] = clamp(cx_m / tw, 0.02, 0.98)
            coords[i, 1] = clamp(fy_m / td, 0.04, 0.99)
            cursor += (eff_w[i] + gap) * fit
        return coords, rots

    back = [i for i, it in enumerate(items) if it["cat"] in ("tent", "inflatable")]
    front = [i for i, it in enumerate(items) if it["cat"] not in ("tent", "inflatable")]
    back.sort(key=lambda i: (0 if items[i]["cat"] == "tent" else 1, -eff_w[i]))
    front.sort(key=lambda i: (0 if items[i]["indoor"] == 1 else (1 if items[i]["cat"] == "furniture" else 2), items[i]["id"]))

    back_on_top = ent_y >= 0.45
    back_cy_frac = 0.28 if back_on_top else 0.72
    front_cy_frac = (0.72 if back else 0.55) if back_on_top else (0.28 if back else 0.45)

    def place_band(idxs: list[int], target_cy_frac: float, min_gap: float):
        if not idxs:
            return
        g = max(0.3, min_gap * gap_mult)
        usable_w = max(2.0, tw - 2.0 * edge_pad)
        # Podziel na 2 pod-rzedy, jesli sie nie mieszcza w jednej linii
        rows: list[list[int]] = [[]]
        cur_w = 0.0
        for idx in idxs:
            need = eff_w[idx] + (g if rows[-1] else 0.0)
            if rows[-1] and cur_w + need > usable_w:
                rows.append([idx])
                cur_w = eff_w[idx]
            else:
                rows[-1].append(idx)
                cur_w += need
        row_step = 0.16 if len(rows) > 1 else 0.0
        for r_idx, row in enumerate(rows):
            total_w = sum(eff_w[i] for i in row) + g * max(0, len(row) - 1)
            fit = min(1.0, usable_w / max(1e-3, total_w))
            cursor = -0.5 * total_w * fit
            offset = (r_idx - 0.5 * (len(rows) - 1)) * row_step
            cy_m = clamp((target_cy_frac + offset) * td, edge_pad + 1.0, td - edge_pad - 0.5)
            # Jesli obiekt ma zasilanie i jest miejsce po bokach, lekkie przesuniecie ku pwr_x
            shift_pwr = 0.0
            if total_w * fit < usable_w * 0.8 and any(items[i]["pwr"] == 1 for i in row):
                free_x = 0.5 * (usable_w - total_w * fit)
                shift_pwr = clamp((pwr_x - 0.5) * 0.35 * tw, -free_x * 0.6, free_x * 0.6)
            for i in row:
                cx_m = 0.5 * tw + shift_pwr + cursor + 0.5 * eff_w[i] * fit
                cx_m = clamp(cx_m, 0.5 * eff_w[i] + edge_pad, max(0.5 * eff_w[i] + edge_pad, tw - 0.5 * eff_w[i] - edge_pad))
                fy_m = clamp(cy_m + 0.5 * eff_d[i], eff_d[i] + edge_pad, max(eff_d[i] + edge_pad, td - edge_pad))
                coords[i, 0] = clamp(cx_m / tw, 0.02, 0.98)
                coords[i, 1] = clamp(fy_m / td, 0.04, 0.99)
                cursor += (eff_w[i] + g) * fit

    place_band(back, back_cy_frac, 1.0)
    place_band(front, front_cy_frac, 0.85)
    return coords, rots


def encode_scenario(
    items: list[dict],
    tw: float,
    td: float,
    scene: str,
    style: str,
    ent_x: float,
    ent_y: float,
    pwr_x: float,
    pwr_y: float,
) -> tuple[np.ndarray, np.ndarray]:
    feat = np.zeros((MAX_SLOTS, SLOT_FEAT_DIM), dtype=np.float32)
    meta = np.zeros((MAX_SLOTS, 8), dtype=np.float32)
    # meta: [w, d, m, is_back, is_food, is_infl, is_pwr, is_q]

    cat_counts: dict[str, int] = {}
    for it in items:
        cat_counts[it["cat"]] = cat_counts.get(it["cat"], 0) + 1
    cat_seen: dict[str, int] = {}

    s_idx = SCENE_INDEX[scene]
    st_idx = STYLE_INDEX[style]
    log_tw = clamp(math.log1p(tw) / LOG_MAX_TERRAIN, 0.0, 1.0)
    log_td = clamp(math.log1p(td) / LOG_MAX_TERRAIN, 0.0, 1.0)
    aspect = clamp((tw / max(1.0, td)) / 4.0, 0.0, 1.0)
    min_dim = max(4.0, min(tw, td))
    n_norm = clamp(len(items) / MAX_SLOTS, 0.0, 1.0)

    for i, it in enumerate(items[:MAX_SLOTS]):
        c = it["cat"]
        ci = CAT_INDEX[c]
        r = cat_seen.get(c, 0)
        cat_seen[c] = r + 1
        rank = r / max(1, cat_counts[c] - 1) if cat_counts[c] > 1 else 0.5

        feat[i, 0] = 1.0
        feat[i, 1] = log_tw
        feat[i, 2] = log_td
        feat[i, 3] = aspect
        feat[i, 4] = clamp(it["w"] / tw, 0.0, 1.0)
        feat[i, 5] = clamp(it["d"] / td, 0.0, 1.0)
        feat[i, 6] = clamp(it["d"] / tw, 0.0, 1.0)
        feat[i, 7] = clamp(it["w"] / td, 0.0, 1.0)
        feat[i, 8] = clamp(it["h"] / 5.0, 0.0, 1.0)
        feat[i, 9] = clamp(it["m"] / min_dim, 0.0, 1.0)
        feat[i, 10] = float(it["rot"])
        feat[i, 11] = float(it["pwr"])
        feat[i, 12] = float(it["q"])
        feat[i, 13] = float(it["indoor"])
        feat[i, 14 + ci] = 1.0
        feat[i, 18 + s_idx] = 1.0
        feat[i, 21 + st_idx] = 1.0
        feat[i, 24] = ent_x
        feat[i, 25] = ent_y
        feat[i, 26] = pwr_x
        feat[i, 27] = pwr_y
        feat[i, 28] = rank
        feat[i, 29] = n_norm

        meta[i, 0] = it["w"]
        meta[i, 1] = it["d"]
        meta[i, 2] = it["m"]
        meta[i, 3] = 1.0 if (scene != "indoor" and c in ("tent", "inflatable")) else 0.0
        meta[i, 4] = 1.0 if c == "food" else 0.0
        meta[i, 5] = 1.0 if c == "inflatable" else 0.0
        meta[i, 6] = float(it["pwr"])
        meta[i, 7] = float(it["q"])

    return feat, meta


def sample_terrain(scene: str) -> tuple[float, float]:
    r = random.random()
    if scene == "indoor":
        return random.uniform(4.5, 22.0), random.uniform(4.5, 18.0)
    if r < 0.38:
        # Waskie lub niestandardowe dzialki (testuja obrot 0/90 st.)
        if random.random() < 0.5:
            return random.uniform(7.5, 12.5), random.uniform(14.0, 32.0)
        return random.uniform(16.0, 34.0), random.uniform(7.5, 12.5)
    if r < 0.80:
        return random.uniform(10.0, 42.0), random.uniform(9.0, 34.0)
    # Duze tereny plenerowe do 120x120 m
    return random.uniform(40.0, 120.0), random.uniform(30.0, 110.0)


def sample_scenario():
    sr = random.random()
    if sr < 0.14:
        scene = "indoor"
    elif sr < 0.28:
        scene = "mixed"
    else:
        scene = "outdoor"

    style = random.choice(["family", "compact", "throughput"])
    _, ent_x, ent_y = random.choice(ENTRANCE_PRESETS)
    # Punkt zasilania zazwyczaj przy krawedzi
    pwr_edge = random.choice(["left", "right", "top", "bottom", "corner"])
    if pwr_edge == "left":
        pwr_x, pwr_y = random.uniform(0.0, 0.08), random.choice([0.22, random.uniform(0.12, 0.88)])
    elif pwr_edge == "right":
        pwr_x, pwr_y = random.uniform(0.92, 1.0), random.choice([0.22, random.uniform(0.12, 0.88)])
    elif pwr_edge == "top":
        pwr_x, pwr_y = random.choice([0.22, random.uniform(0.12, 0.88)]), random.uniform(0.0, 0.08)
    elif pwr_edge == "bottom":
        pwr_x, pwr_y = random.choice([0.22, random.uniform(0.12, 0.88)]), random.uniform(0.92, 1.0)
    else:
        pwr_x, pwr_y = random.choice([0.08, 0.92]), random.choice([0.10, 0.90])

    tw, td = sample_terrain(scene)
    items: list[dict] = []

    if scene == "indoor":
        items += [CATALOG[6]] * random.choice([1, 1, 2])
        if random.random() < 0.65:
            items += [CATALOG[2]] * random.randint(1, 5)
        if random.random() < 0.35:
            items += [CATALOG[4]] * 1
        if random.random() < 0.25:
            items += [CATALOG[5]] * 1
    else:
        if random.random() < 0.78:
            t_choice = random.choice([CATALOG[0], CATALOG[1]])
            items += [t_choice] * random.choice([1, 1, 1, 2])
        if random.random() < 0.78:
            items += [CATALOG[3]] * random.choice([1, 1, 2])
        if random.random() < 0.55:
            items += [CATALOG[2]] * random.randint(1, 4)
        if random.random() < 0.72:
            items += [CATALOG[4]] * random.choice([1, 2])
        if random.random() < 0.65:
            items += [CATALOG[5]] * random.choice([1, 2])
        if scene == "mixed":
            items += [CATALOG[6]] * random.choice([1, 2])
        if not items:
            items = [CATALOG[0], CATALOG[4]]

    items = sort_items(items)
    feat, meta = encode_scenario(items, tw, td, scene, style, ent_x, ent_y, pwr_x, pwr_y)
    t_coords, t_rots = teacher_layout(items, tw, td, scene, style, ent_x, ent_y, pwr_x, pwr_y)
    ctx = np.array(
        [tw, td, ent_x, ent_y, pwr_x, pwr_y, float(STYLE_INDEX[style]), float(SCENE_INDEX[scene])],
        dtype=np.float32,
    )
    return feat, meta, ctx, t_coords, t_rots


def build_dataset(n: int):
    feats = np.zeros((n, MAX_SLOTS, SLOT_FEAT_DIM), dtype=np.float32)
    metas = np.zeros((n, MAX_SLOTS, 8), dtype=np.float32)
    ctxs = np.zeros((n, 8), dtype=np.float32)
    t_coords = np.zeros((n, MAX_SLOTS, 2), dtype=np.float32)
    t_rots = np.zeros((n, MAX_SLOTS), dtype=np.float32)
    for k in range(n):
        feats[k], metas[k], ctxs[k], t_coords[k], t_rots[k] = sample_scenario()
    return (
        torch.from_numpy(feats),
        torch.from_numpy(metas),
        torch.from_numpy(ctxs),
        torch.from_numpy(t_coords),
        torch.from_numpy(t_rots),
    )


class SelfAttentionBlock(nn.Module):
    """Jawny Multi-Head Self-Attention (100% kompatybilny z ONNX opset 17 / WASM)."""

    def __init__(self, d_model: int = 64, n_heads: int = 4, ff_dim: int = 128, dropout: float = 0.05):
        super().__init__()
        self.d_model = d_model
        self.n_heads = n_heads
        self.d_head = d_model // n_heads
        self.scale = self.d_head ** -0.5

        self.norm1 = nn.LayerNorm(d_model)
        self.qkv = nn.Linear(d_model, d_model * 3)
        self.proj = nn.Linear(d_model, d_model)
        self.drop = nn.Dropout(dropout)

        self.norm2 = nn.LayerNorm(d_model)
        self.ff1 = nn.Linear(d_model, ff_dim)
        self.ff2 = nn.Linear(ff_dim, d_model)

    def forward(self, x: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        b, s, _ = x.shape
        h = self.norm1(x)
        qkv = self.qkv(h).view(b, s, 3, self.n_heads, self.d_head)
        q = qkv[:, :, 0].permute(0, 2, 1, 3)  # [B, H, S, Dh]
        k = qkv[:, :, 1].permute(0, 2, 1, 3)
        v = qkv[:, :, 2].permute(0, 2, 1, 3)

        scores = torch.matmul(q, k.transpose(-2, -1)) * self.scale
        key_mask = mask.view(b, 1, 1, s)
        scores = scores + (1.0 - key_mask) * (-1e4)
        attn = F.softmax(scores, dim=-1)
        attn = self.drop(attn)

        out = torch.matmul(attn, v).permute(0, 2, 1, 3).reshape(b, s, self.d_model)
        x = x + self.drop(self.proj(out))

        h2 = self.norm2(x)
        x = x + self.drop(self.ff2(F.gelu(self.ff1(h2))))
        return x * mask.unsqueeze(-1)


class LayoutTransformerV2(nn.Module):
    def __init__(self, in_dim: int = SLOT_FEAT_DIM, d_model: int = 64, n_heads: int = 4, n_layers: int = 3):
        super().__init__()
        self.embed = nn.Sequential(
            nn.Linear(in_dim, d_model),
            nn.LayerNorm(d_model),
            nn.GELU(),
            nn.Linear(d_model, d_model),
        )
        self.blocks = nn.ModuleList(
            [SelfAttentionBlock(d_model=d_model, n_heads=n_heads, ff_dim=d_model * 2, dropout=0.05) for _ in range(n_layers)]
        )
        self.norm_out = nn.LayerNorm(d_model)

        self.coord_head = nn.Sequential(
            nn.Linear(d_model * 3, d_model),
            nn.GELU(),
            nn.Linear(d_model, 2),
        )
        self.rot_head = nn.Sequential(
            nn.Linear(d_model * 3, d_model // 2),
            nn.GELU(),
            nn.Linear(d_model // 2, 1),
        )
        self.quality_head = nn.Sequential(
            nn.Linear(d_model * 2, d_model),
            nn.GELU(),
            nn.Linear(d_model, 2),
        )

    def forward(self, features: torch.Tensor):
        mask = features[:, :, 0]  # [B, S]
        m_exp = mask.unsqueeze(-1)
        h = self.embed(features) * m_exp
        for blk in self.blocks:
            h = blk(h, mask)
        h = self.norm_out(h) * m_exp

        denom = m_exp.sum(dim=1, keepdim=True).clamp(min=1.0)
        mean_pool = (h * m_exp).sum(dim=1, keepdim=True) / denom
        max_pool = (h + (1.0 - m_exp) * (-1e4)).max(dim=1, keepdim=True).values
        global_feat = torch.cat([mean_pool, max_pool], dim=-1)  # [B, 1, 2D]
        h_cat = torch.cat([h, global_feat.expand(-1, h.shape[1], -1)], dim=-1)

        raw_xy = torch.sigmoid(self.coord_head(h_cat))
        x_norm = 0.02 + raw_xy[:, :, 0:1] * 0.96
        y_norm = 0.04 + raw_xy[:, :, 1:2] * 0.95
        coords = torch.cat([x_norm, y_norm], dim=-1) * m_exp

        can_rot = features[:, :, 10:11]
        rot_logits = self.rot_head(h_cat) * m_exp * can_rot + (1.0 - can_rot) * (-8.0) * m_exp
        quality = torch.sigmoid(self.quality_head(global_feat.squeeze(1)))
        return coords, rot_logits, quality


def compute_physics_terms(
    coords: torch.Tensor,
    rot_prob: torch.Tensor,
    feats: torch.Tensor,
    metas: torch.Tensor,
    ctxs: torch.Tensor,
):
    mask = feats[:, :, 0]
    mask_sum = mask.sum().clamp(min=1.0)
    can_rot = feats[:, :, 10]
    p_rot = rot_prob.squeeze(-1) * can_rot * mask

    w0 = metas[:, :, 0]
    d0 = metas[:, :, 1]
    safety_m = metas[:, :, 2]
    is_back = metas[:, :, 3]
    is_food = metas[:, :, 4]
    is_infl = metas[:, :, 5]
    is_pwr = metas[:, :, 6]
    is_q = metas[:, :, 7]
    is_indoor_item = feats[:, :, 13]

    eff_w = (1.0 - p_rot) * w0 + p_rot * d0
    eff_d = (1.0 - p_rot) * d0 + p_rot * w0

    tw = ctxs[:, 0:1]
    td = ctxs[:, 1:2]
    ent_x_m = ctxs[:, 2:3] * tw
    ent_y_m = ctxs[:, 3:4] * td
    pwr_x_m = ctxs[:, 4:5] * tw
    pwr_y_m = ctxs[:, 5:6] * td
    style_id = ctxs[:, 6:7]  # 0 family, 1 compact, 2 throughput

    is_family = (style_id < 0.5).float()
    is_compact = ((style_id >= 0.5) & (style_id < 1.5)).float()
    is_through = (style_id >= 1.5).float()

    gap_mult = (is_family * 1.25 + is_compact * 0.60 + is_through * 1.05).unsqueeze(-1)
    edge_pad = is_family * 0.55 + is_compact * 0.25 + is_through * 0.45
    q_depth = (is_family * 1.3 + is_compact * 0.6 + is_through * 1.8).unsqueeze(-1)
    pwr_w = is_family * 0.08 + is_compact * 0.16 + is_through * 0.12

    cx_m = coords[:, :, 0] * tw
    fy_m = coords[:, :, 1] * td
    cy_m = fy_m - 0.5 * eff_d

    # 1. Granice terenu w realnych metrach (po obrocie!)
    left_v = F.relu((0.5 * eff_w + edge_pad) - cx_m)
    right_v = F.relu((cx_m + 0.5 * eff_w + edge_pad) - tw)
    top_v = F.relu((eff_d + edge_pad) - fy_m)
    bot_v = F.relu((fy_m + edge_pad) - td)
    bound_viol_m = (left_v + right_v + top_v + bot_v) * mask
    loss_bounds = (bound_viol_m * 0.55 + (bound_viol_m ** 2) * 0.35).sum() / mask_sum

    # 2. Kolizje AABB w realnych metrach + marginesy bezpieczenstwa
    dx = (cx_m.unsqueeze(2) - cx_m.unsqueeze(1)).abs()
    dy = (cy_m.unsqueeze(2) - cy_m.unsqueeze(1)).abs()
    base_gap = 0.5 * (safety_m.unsqueeze(2) + safety_m.unsqueeze(1)) * gap_mult
    req_x = 0.5 * (eff_w.unsqueeze(2) + eff_w.unsqueeze(1)) + base_gap
    req_y = 0.5 * (eff_d.unsqueeze(2) + eff_d.unsqueeze(1)) + base_gap

    pair_mask = mask.unsqueeze(2) * mask.unsqueeze(1)
    tri = torch.triu(torch.ones(MAX_SLOTS, MAX_SLOTS, device=coords.device), diagonal=1).unsqueeze(0)
    pm = pair_mask * tri

    ox = F.relu(req_x - dx)
    oy = F.relu(req_y - dy)
    norm_scale = (tw * td).unsqueeze(-1).clamp(min=16.0)
    overlap_area = ox * oy * pm
    loss_overlap = (overlap_area / (0.08 * norm_scale) + (ox.clamp(max=1.5) * oy.clamp(max=1.5) * pm) * 0.25).sum() / pm.sum().clamp(min=1.0)

    # 3. Strefa kolejki z przodu waty/popcornu (kierunek ku wejsciu)
    dir_y = torch.where(ent_y_m >= 0.5 * td, torch.ones_like(ent_y_m), -torch.ones_like(ent_y_m))
    q_cy_m = fy_m + dir_y * (0.5 * q_depth.squeeze(-1))
    q_dx = (cx_m.unsqueeze(2) - cx_m.unsqueeze(1)).abs()
    q_dy = (q_cy_m.unsqueeze(2) - cy_m.unsqueeze(1)).abs()
    q_req_x = 0.5 * (eff_w.unsqueeze(2) + eff_w.unsqueeze(1)) + 0.15
    q_req_y = 0.5 * (q_depth + eff_d.unsqueeze(1)) + 0.10
    eye = torch.eye(MAX_SLOTS, device=coords.device).unsqueeze(0)
    q_pair = is_q.unsqueeze(2) * mask.unsqueeze(1) * (1.0 - eye)
    q_ov = F.relu(q_req_x - q_dx) * F.relu(q_req_y - q_dy) * q_pair
    loss_queue = (q_ov / (0.06 * norm_scale)).sum() / q_pair.sum().clamp(min=1.0)

    # 4. Hierarchia glebokosci wzgledem wejscia (duze z tylu, gastro/stoly blizej wejscia)
    dist_ent = torch.sqrt((cx_m - ent_x_m) ** 2 + (cy_m - ent_y_m) ** 2 + 1e-4)
    is_front = (1.0 - is_back) * mask
    pair_bf = is_back.unsqueeze(2) * is_front.unsqueeze(1)
    diag = torch.sqrt(tw ** 2 + td ** 2).clamp(min=6.0)
    loss_depth = (F.relu((dist_ent.unsqueeze(1) - dist_ent.unsqueeze(2)) / diag.unsqueeze(-1) + 0.08) * pair_bf).sum() / pair_bf.sum().clamp(min=1.0)

    # 5. Separacja dmuchanca od gastronomii (szczegolnie w stylu family)
    pair_fi = is_food.unsqueeze(2) * is_infl.unsqueeze(1)
    min_fi = (is_family * 4.5 + is_compact * 1.5 + is_through * 3.0).unsqueeze(-1)
    eucl_ij = torch.sqrt(dx ** 2 + dy ** 2 + 1e-4)
    loss_fi = (F.relu(min_fi - eucl_ij) / diag.unsqueeze(-1) * pair_fi).sum() / pair_fi.sum().clamp(min=1.0)

    # 6. Dlugosc kabla zasilajacego dla obiektow wymagajacych pradu
    dist_pwr = torch.sqrt((cx_m - pwr_x_m) ** 2 + (cy_m - pwr_y_m) ** 2 + 1e-4)
    loss_power = ((dist_pwr / diag) * is_pwr * mask * pwr_w).sum() / (is_pwr * mask).sum().clamp(min=1.0)

    # 7. Fontanna w scenie mixed blizej namiotu (oslona), bez nachodzenia
    is_tent = feats[:, :, 14] * mask
    pair_ft = is_indoor_item.unsqueeze(2) * is_tent.unsqueeze(1)
    target_ft = 0.5 * (eff_w.unsqueeze(2) + eff_w.unsqueeze(1)) + 2.2
    loss_mixed = (F.relu(eucl_ij - target_ft) / diag.unsqueeze(-1) * pair_ft).sum() / pair_ft.sum().clamp(min=1.0)

    # 8. Mala strefa wejsciowa — nie blokowac samego wejscia
    ent_clear = (is_family * 2.2 + is_compact * 1.0 + is_through * 2.5)
    loss_ent = (F.relu(ent_clear - dist_ent) / diag * mask).sum() / mask_sum

    # 9. Lekka regularyzacja ku ostrym decyzjom 0/90
    rot_sharp = (p_rot * (1.0 - p_rot) * can_rot * mask).sum() / (can_rot * mask).sum().clamp(min=1.0)

    return {
        "bounds": loss_bounds,
        "overlap": loss_overlap,
        "queue": loss_queue,
        "depth": loss_depth,
        "fi": loss_fi,
        "power": loss_power,
        "mixed": loss_mixed,
        "ent": loss_ent,
        "rot_sharp": rot_sharp,
    }


@torch.no_grad()
def compute_quality_targets(
    coords: torch.Tensor,
    rot_logits: torch.Tensor,
    feats: torch.Tensor,
    metas: torch.Tensor,
    ctxs: torch.Tensor,
) -> tuple[torch.Tensor, torch.Tensor]:
    mask = feats[:, :, 0]
    can_rot = feats[:, :, 10]
    r_hard = ((torch.sigmoid(rot_logits).squeeze(-1) > 0.5).float() * can_rot) * mask

    w0 = metas[:, :, 0]
    d0 = metas[:, :, 1]
    safety_m = metas[:, :, 2]
    is_pwr = metas[:, :, 6]

    eff_w = (1.0 - r_hard) * w0 + r_hard * d0
    eff_d = (1.0 - r_hard) * d0 + r_hard * w0

    tw = ctxs[:, 0:1]
    td = ctxs[:, 1:2]
    pwr_x_m = ctxs[:, 4:5] * tw
    pwr_y_m = ctxs[:, 5:6] * td

    cx_m = coords[:, :, 0] * tw
    fy_m = coords[:, :, 1] * td
    cy_m = fy_m - 0.5 * eff_d

    # Twarde granice (tolerancja 0.05 m)
    bv = (
        F.relu((0.5 * eff_w) - cx_m)
        + F.relu((cx_m + 0.5 * eff_w) - tw)
        + F.relu(eff_d - fy_m)
        + F.relu(fy_m - td)
    ) * mask
    max_bv = bv.max(dim=1).values
    sum_bv = bv.sum(dim=1)

    # Twarde kolizje AABB (tolerancja 0.05 m)
    dx = (cx_m.unsqueeze(2) - cx_m.unsqueeze(1)).abs()
    dy = (cy_m.unsqueeze(2) - cy_m.unsqueeze(1)).abs()
    req_x_hard = 0.5 * (eff_w.unsqueeze(2) + eff_w.unsqueeze(1)) - 0.05
    req_y_hard = 0.5 * (eff_d.unsqueeze(2) + eff_d.unsqueeze(1)) - 0.05
    tri = torch.triu(torch.ones(MAX_SLOTS, MAX_SLOTS, device=coords.device), diagonal=1).unsqueeze(0)
    pm = mask.unsqueeze(2) * mask.unsqueeze(1) * tri
    hard_ov = ((F.relu(req_x_hard - dx) > 0.0) & (F.relu(req_y_hard - dy) > 0.0) & (pm > 0.5)).float()
    hard_col_cnt = hard_ov.sum(dim=(1, 2))

    # Miekki margines bezpieczenstwa
    gap = 0.5 * (safety_m.unsqueeze(2) + safety_m.unsqueeze(1))
    ov_m = F.relu(0.5 * (eff_w.unsqueeze(2) + eff_w.unsqueeze(1)) + gap - dx) * F.relu(
        0.5 * (eff_d.unsqueeze(2) + eff_d.unsqueeze(1)) + gap - dy
    ) * pm
    margin_pen = (ov_m.sum(dim=(1, 2)) / 6.0).clamp(0.0, 1.0)

    # Energia / dlugosc kabla
    diag = torch.sqrt(tw ** 2 + td ** 2).squeeze(1).clamp(min=6.0)
    dist_pwr = torch.sqrt((cx_m - pwr_x_m) ** 2 + (cy_m - pwr_y_m) ** 2 + 1e-4)
    mean_pwr = (dist_pwr * is_pwr * mask).sum(dim=1) / (is_pwr * mask).sum(dim=1).clamp(min=1.0)
    pwr_pen = (mean_pwr / diag).clamp(0.0, 1.0)

    fit_target = ((hard_col_cnt < 0.5) & (max_bv < 0.08)).float()
    score_target = (
        1.0
        - 0.45 * (hard_col_cnt > 0.5).float()
        - 0.25 * (sum_bv / 3.0).clamp(0.0, 1.0)
        - 0.20 * margin_pen
        - 0.10 * pwr_pen
    ).clamp(0.0, 1.0)
    return score_target, fit_target


@torch.no_grad()
def evaluate_np(
    coords: np.ndarray,
    rot_logits: np.ndarray,
    quality: np.ndarray,
    feats: np.ndarray,
    metas: np.ndarray,
    ctxs: np.ndarray,
) -> dict:
    n = feats.shape[0]
    col_free = 0
    bound_ok = 0
    feasible = 0
    feasible_ok = 0
    rot_used = 0
    rot_elig = 0
    pwr_dists = []
    fi_seps = []
    score_errs = []
    fit_hits = 0

    for k in range(n):
        active = np.where(feats[k, :, 0] > 0.5)[0]
        tw, td = float(ctxs[k, 0]), float(ctxs[k, 1])
        px, py = float(ctxs[k, 4]) * tw, float(ctxs[k, 5]) * td

        boxes = []
        has_bv = False
        sum_bv = 0.0
        area_sum = 0.0
        for i in active:
            can_r = feats[k, i, 10] > 0.5
            r = can_r and (1.0 / (1.0 + math.exp(-float(rot_logits[k, i, 0])))) > 0.5
            if can_r:
                rot_elig += 1
                if r:
                    rot_used += 1
            ew = float(metas[k, i, 1] if r else metas[k, i, 0])
            ed = float(metas[k, i, 0] if r else metas[k, i, 1])
            cx = float(coords[k, i, 0]) * tw
            fy = float(coords[k, i, 1]) * td
            cy = fy - 0.5 * ed
            bv = max(0.0, 0.5 * ew - cx) + max(0.0, cx + 0.5 * ew - tw) + max(0.0, ed - fy) + max(0.0, fy - td)
            sum_bv += bv
            if bv > 0.08:
                has_bv = True
            area_sum += ew * ed
            boxes.append((i, cx, cy, ew, ed))
            if metas[k, i, 6] > 0.5:
                pwr_dists.append(math.hypot(cx - px, cy - py))

        has_col = False
        hard_col_cnt = 0
        for a in range(len(boxes)):
            ia, ax, ay, aw, ad = boxes[a]
            for b in range(a + 1, len(boxes)):
                ib, bx, by, bw, bd = boxes[b]
                if abs(ax - bx) < 0.5 * (aw + bw) - 0.05 and abs(ay - by) < 0.5 * (ad + bd) - 0.05:
                    has_col = True
                    hard_col_cnt += 1
                if (metas[k, ia, 4] > 0.5 and metas[k, ib, 5] > 0.5) or (metas[k, ib, 4] > 0.5 and metas[k, ia, 5] > 0.5):
                    fi_seps.append(math.hypot(ax - bx, ay - by))

        if not has_col:
            col_free += 1
        if not has_bv:
            bound_ok += 1

        is_feas = area_sum <= tw * td * 0.68
        if is_feas:
            feasible += 1
            if (not has_col) and (not has_bv):
                feasible_ok += 1

        fit_gt = 1.0 if ((not has_col) and (not has_bv)) else 0.0
        fit_pred = 1.0 if quality[k, 1] >= 0.5 else 0.0
        if fit_pred == fit_gt:
            fit_hits += 1
        score_gt = max(0.0, min(1.0, 1.0 - 0.45 * (1.0 if has_col else 0.0) - 0.25 * min(1.0, sum_bv / 3.0)))
        score_errs.append(abs(float(quality[k, 0]) - score_gt))

    return {
        "collision_free_pct": round(100.0 * col_free / n, 2),
        "boundary_ok_pct": round(100.0 * bound_ok / n, 2),
        "collision_and_bound_feasible_pct": round(100.0 * feasible_ok / max(1, feasible), 2),
        "feasible_count": int(feasible),
        "rotation_used_pct": round(100.0 * rot_used / max(1, rot_elig), 2),
        "mean_power_dist_m": round(float(np.mean(pwr_dists)) if pwr_dists else 0.0, 2),
        "mean_infl_food_sep_m": round(float(np.mean(fi_seps)) if fi_seps else 0.0, 2),
        "fit_acc_pct": round(100.0 * fit_hits / n, 2),
        "score_mae": round(float(np.mean(score_errs)), 4),
    }


def main():
    t0 = time.time()
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Device: {device}")

    train_data = build_dataset(40000)
    val_data = build_dataset(2000)
    train_tensors = [t.to(device) for t in train_data]
    val_feats, val_metas, val_ctxs, _, _ = val_data

    model = LayoutTransformerV2().to(device)
    params = sum(p.numel() for p in model.parameters())
    print(f"Params: {params}")

    epochs = 65
    batch_size = 256
    opt = torch.optim.AdamW(model.parameters(), lr=2.5e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=epochs, eta_min=1e-4)
    n_train = train_tensors[0].shape[0]

    for epoch in range(1, epochs + 1):
        model.train()
        # Etap 1 (1..18): cieply start z nauczyciela; Etap 2 (19..65): optymalizacja fizyczna
        progress = (epoch - 1) / max(1, epochs - 1)
        if epoch <= 18:
            w_teacher = 1.0
            w_phys = 0.65
            tau = 1.0
        else:
            w_teacher = max(0.03, 0.35 * (1.0 - (epoch - 18) / (epochs - 18)))
            w_phys = 1.0
            tau = max(0.30, 1.0 - 0.70 * ((epoch - 18) / (epochs - 18)))

        perm = torch.randperm(n_train, device=device)
        tot_loss = 0.0
        steps = 0
        for s in range(0, n_train, batch_size):
            idx = perm[s : s + batch_size]
            f, m, c, tc, tr = [t[idx] for t in train_tensors]
            mask = f[:, :, 0]
            mask_sum = mask.sum().clamp(min=1.0)
            can_rot = f[:, :, 10]

            opt.zero_grad()
            coords, rot_logits, quality = model(f)
            rot_prob = torch.sigmoid(rot_logits / tau)

            # Straty nauczyciela
            loss_t_xy = (((coords - tc) ** 2) * mask.unsqueeze(-1)).sum() / (mask_sum * 2.0)
            rot_mask = (can_rot * mask).clamp(min=0.0)
            loss_t_rot = (
                F.binary_cross_entropy_with_logits(rot_logits.squeeze(-1), tr, reduction="none") * rot_mask
            ).sum() / rot_mask.sum().clamp(min=1.0)

            # Straty fizyczne i ergonomiczne
            ph = compute_physics_terms(coords, rot_prob, f, m, c)
            loss_phys = (
                14.0 * ph["overlap"]
                + 28.0 * ph["bounds"]
                + 4.0 * ph["queue"]
                + 0.75 * ph["depth"]
                + 0.50 * ph["fi"]
                + 1.0 * ph["power"]
                + 0.45 * ph["mixed"]
                + 0.55 * ph["ent"]
                + (0.04 if epoch > 25 else 0.0) * ph["rot_sharp"]
            )

            # Kalibracja glowicy quality na faktycznych wynikach modelu
            score_gt, fit_gt = compute_quality_targets(coords.detach(), rot_logits.detach(), f, m, c)
            loss_q = F.mse_loss(quality[:, 0], score_gt) + F.binary_cross_entropy(
                quality[:, 1].clamp(1e-4, 1.0 - 1e-4), fit_gt
            )

            loss = w_teacher * (loss_t_xy + 0.15 * loss_t_rot) + w_phys * loss_phys + 0.35 * loss_q
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step()

            tot_loss += float(loss.item())
            steps += 1
        scheduler.step()
        if epoch in (1, 10, 18, 30, 45, epochs):
            print(
                f"Epoch {epoch:02d}/{epochs} | wT={w_teacher:.2f} tau={tau:.2f} | loss={tot_loss / steps:.4f}"
            )

    model.eval()
    with torch.no_grad():
        vc, vr, vq = model(val_feats.to(device))
        vc_np, vr_np, vq_np = vc.cpu().numpy(), vr.cpu().numpy(), vq.cpu().numpy()

    metrics = evaluate_np(vc_np, vr_np, vq_np, val_feats.numpy(), val_metas.numpy(), val_ctxs.numpy())
    print(f"Validation metrics: {json.dumps(metrics, ensure_ascii=False)}")

    # Eksport do ONNX (opset 17, 3 nazwane wyjscia)
    model_cpu = model.to("cpu").eval()
    dummy = torch.zeros(1, MAX_SLOTS, SLOT_FEAT_DIM, dtype=torch.float32)
    dummy[0, 0, 0] = 1.0
    export_kwargs = dict(
        input_names=["features"],
        output_names=["coords", "rot_logits", "quality"],
        opset_version=17,
        dynamic_axes={
            "features": {0: "batch"},
            "coords": {0: "batch"},
            "rot_logits": {0: "batch"},
            "quality": {0: "batch"},
        },
    )
    if "dynamo" in inspect.signature(torch.onnx.export).parameters:
        export_kwargs["dynamo"] = False
    torch.onnx.export(model_cpu, dummy, str(ONNX_PATH), **export_kwargs)
    onnx.checker.check_model(onnx.load(str(ONNX_PATH)))

    sess = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
    max_diff = 0.0
    vf_np = val_feats.numpy()
    for k in range(64):
        ort_c, ort_r, ort_q = sess.run(
            ["coords", "rot_logits", "quality"], {"features": vf_np[k : k + 1]}
        )
        max_diff = max(
            max_diff,
            float(np.max(np.abs(ort_c - vc_np[k : k + 1]))),
            float(np.max(np.abs(ort_r - vr_np[k : k + 1]))),
            float(np.max(np.abs(ort_q - vq_np[k : k + 1]))),
        )

    size_kb = round(ONNX_PATH.stat().st_size / 1024.0, 2)
    elapsed_s = round(time.time() - t0, 1)
    meta = {
        "schemaVersion": 2,
        "modelName": "slodkolandia-layout-v2.1",
        "architecture": "Transformer(d=64,h=4,L=3)+MultiHead",
        "opset": 17,
        "maxSlots": MAX_SLOTS,
        "slotFeatDim": SLOT_FEAT_DIM,
        "maxTerrainM": MAX_TERRAIN_M,
        "categories": CAT_INDEX,
        "scenes": SCENE_INDEX,
        "styles": STYLE_INDEX,
        "params": params,
        "sizeKb": size_kb,
        "trainTimeS": elapsed_s,
        "metrics": metrics,
        "pytorchOnnxMaxDiff": round(max_diff, 7),
    }
    META_PATH.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"OK: {ONNX_PATH} ({size_kb} KiB, {elapsed_s}s) | max_diff={max_diff:.7f}")


if __name__ == "__main__":
    main()
