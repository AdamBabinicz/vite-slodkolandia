import type * as OrtModule from "onnxruntime-web/wasm";
import type { ResolvedConfiguratorItem } from "@/data/configuratorAssets";
import {
  ruleBasedLayoutAdvisor,
  type LayoutResult,
  type PlacedItem,
  type TerrainInput,
} from "./layoutAdvisor";

const MODEL_URL = "/models/layout_model.onnx";
const ORT_WASM_CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const MAX_SLOTS = 12;
const SLOT_FEAT_DIM = 14;

const CAT_INDEX: Record<string, number> = {
  tent: 0,
  inflatable: 1,
  furniture: 2,
  food: 3,
};

let ortRef: typeof OrtModule | null = null;
let sessionPromise: Promise<OrtModule.InferenceSession> | null = null;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

async function getSession(): Promise<{
  ort: typeof OrtModule;
  session: OrtModule.InferenceSession;
}> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import("onnxruntime-web/wasm");
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmPaths = ORT_WASM_CDN;
      ortRef = ort;
      return ort.InferenceSession.create(MODEL_URL, {
        executionProviders: ["wasm"],
      });
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  }
  const session = await sessionPromise;
  if (!ortRef) {
    ortRef = await import("onnxruntime-web/wasm");
  }
  return { ort: ortRef, session };
}

function encodePlacedItems(
  placed: PlacedItem[],
  terrain: TerrainInput,
  sceneType: LayoutResult["sceneType"],
  itemsByOffer: Map<string, ResolvedConfiguratorItem>
): { sorted: PlacedItem[]; features: Float32Array } {
  const sorted = [...placed].sort((a, b) => {
    const ca = CAT_INDEX[a.category] ?? 3;
    const cb = CAT_INDEX[b.category] ?? 3;
    if (ca !== cb) return ca - cb;
    if (b.widthM !== a.widthM) return b.widthM - a.widthM;
    return a.offerId.localeCompare(b.offerId);
  });

  const isIndoor = sceneType === "indoor";
  const bandOf = (it: PlacedItem) =>
    isIndoor ? "front" : it.category === "tent" || it.category === "inflatable" ? "back" : "front";

  const bandCounts: Record<string, number> = {};
  for (const it of sorted.slice(0, MAX_SLOTS)) {
    const b = bandOf(it);
    bandCounts[b] = (bandCounts[b] || 0) + 1;
  }
  const bandSeen: Record<string, number> = {};

  const features = new Float32Array(MAX_SLOTS * SLOT_FEAT_DIM);
  const tw = Math.max(4, terrain.widthM);
  const td = Math.max(4, terrain.depthM);

  for (let i = 0; i < Math.min(sorted.length, MAX_SLOTS); i++) {
    const it = sorted[i];
    const meta = itemsByOffer.get(it.offerId);
    const margin = meta?.safetyMarginM ?? 0.5;
    const catIdx = CAT_INDEX[it.category] ?? 3;
    const b = bandOf(it);
    const r = bandSeen[b] || 0;
    bandSeen[b] = r + 1;
    const totalInBand = bandCounts[b] || 1;
    const rank = totalInBand > 1 ? r / (totalInBand - 1) : 0.5;

    const base = i * SLOT_FEAT_DIM;
    features[base + 0] = 1.0;
    features[base + 1] = clamp(tw / 40.0, 0, 1);
    features[base + 2] = clamp(td / 30.0, 0, 1);
    features[base + 3] = clamp(it.widthM / tw, 0, 1);
    features[base + 4] = clamp(it.depthM / td, 0, 1);
    features[base + 5] = clamp(it.heightM / 5.0, 0, 1);
    features[base + 6] = clamp(margin / tw, 0, 1);
    features[base + 7 + catIdx] = 1.0;
    features[base + 11] = isIndoor ? 0.0 : 1.0;
    features[base + 12] = isIndoor ? 1.0 : 0.0;
    features[base + 13] = rank;
  }

  return { sorted, features };
}

function clampInsideTerrain(
  p: PlacedItem,
  tw: number,
  td: number,
  edgePadM = 0.35
): void {
  const padX = Math.min(edgePadM, Math.max(0, (tw - p.widthM) / 2));
  const padY = Math.min(edgePadM, Math.max(0, (td - p.depthM) / 2));
  if (p.widthM >= tw) {
    p.xNorm = 0.5;
  } else {
    const minX = (p.widthM / 2 + padX) / tw;
    const maxX = 1 - minX;
    p.xNorm = clamp(p.xNorm, minX, maxX);
  }
  if (p.depthM >= td) {
    p.yNorm = 1.0;
  } else {
    const minY = (p.depthM + padY) / td;
    const maxY = (td - padY) / td;
    p.yNorm = clamp(p.yNorm, minY, maxY);
  }
}

function resolveResidualOverlaps(
  placed: PlacedItem[],
  terrain: TerrainInput,
  itemsByOffer: Map<string, ResolvedConfiguratorItem>
): PlacedItem[] {
  const tw = Math.max(4, terrain.widthM);
  const td = Math.max(4, terrain.depthM);
  const out = placed.map((p) => ({ ...p }));

  // 1. Najpierw ścisłe sprowadzenie pełnych obrysów do wnętrza działki
  for (const p of out) {
    clampInsideTerrain(p, tw, td, 0.35);
  }

  // 2. Rozsuwanie wszystkich par w realnych metrach (bez sztucznego limitu 0.32)
  const getGap = (a: PlacedItem, b: PlacedItem) => {
    const ma = itemsByOffer.get(a.offerId)?.safetyMarginM ?? 0.4;
    const mb = itemsByOffer.get(b.offerId)?.safetyMarginM ?? 0.4;
    return Math.min(0.6, 0.5 * (ma + mb));
  };

  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    // Próba 1: z buforem, w ostatnich przebiegach minimalny odstęp 0.15 m
    const strict = pass < 5;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const gap = strict ? getGap(a, b) : 0.15;

        const ax0 = a.xNorm * tw - a.widthM / 2;
        const ax1 = ax0 + a.widthM;
        const ay1 = a.yNorm * td;
        const ay0 = ay1 - a.depthM;

        const bx0 = b.xNorm * tw - b.widthM / 2;
        const bx1 = bx0 + b.widthM;
        const by1 = b.yNorm * td;
        const by0 = by1 - b.depthM;

        const reqX = 0.5 * (a.widthM + b.widthM) + gap;
        const reqY = 0.5 * (a.depthM + b.depthM) + gap;
        const acx = 0.5 * (ax0 + ax1);
        const bcx = 0.5 * (bx0 + bx1);
        const acy = 0.5 * (ay0 + ay1);
        const bcy = 0.5 * (by0 + by1);

        const dx = bcx - acx;
        const dy = bcy - acy;
        const ox = reqX - Math.abs(dx);
        const oy = reqY - Math.abs(dy);

        if (ox > 0.01 && oy > 0.01) {
          moved = true;
          // Jeśli oba są z tyłu (namiot + dmuchaniec) preferuj rozsunąć poziomo
          const bothLarge =
            (a.category === "tent" || a.category === "inflatable") &&
            (b.category === "tent" || b.category === "inflatable");
          if (bothLarge || ox <= oy) {
            const sign = dx === 0 ? (i < j ? 1 : -1) : Math.sign(dx);
            const pushM = ox * 0.52;
            a.xNorm -= (sign * pushM) / tw;
            b.xNorm += (sign * pushM) / tw;
          } else {
            const sign = dy === 0 ? (i < j ? 1 : -1) : Math.sign(dy);
            const pushM = oy * 0.52;
            a.yNorm -= (sign * pushM) / td;
            b.yNorm += (sign * pushM) / td;
          }
          clampInsideTerrain(a, tw, td, 0.25);
          clampInsideTerrain(b, tw, td, 0.25);
        }
      }
    }
    if (!moved) break;
  }

  return out;
}

export async function planWithOnnxLayoutAdvisor(
  items: ResolvedConfiguratorItem[],
  quantities: Record<string, number>,
  terrain: TerrainInput
): Promise<LayoutResult> {
  const base = ruleBasedLayoutAdvisor.plan(items, quantities, terrain);
  if (base.placed.length === 0 || base.placed.length > MAX_SLOTS) {
    return base;
  }

  try {
    const { ort, session } = await getSession();
    const itemsByOffer = new Map(items.map((it) => [it.offerId, it]));
    const { sorted, features } = encodePlacedItems(
      base.placed,
      terrain,
      base.sceneType,
      itemsByOffer
    );

    const inputTensor = new ort.Tensor("float32", features, [
      1,
      MAX_SLOTS,
      SLOT_FEAT_DIM,
    ]);
    const outputs = await session.run({ features: inputTensor });
    const coordsTensor = outputs.coords ?? Object.values(outputs)[0];
    const data = coordsTensor.data as Float32Array;

    const updated = sorted.map((it, i) => {
      const x = Number(data[i * 2]);
      const y = Number(data[i * 2 + 1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return it;
      return {
        ...it,
        xNorm: clamp(x, 0.0, 1.0),
        yNorm: clamp(y, 0.0, 1.0),
      };
    });

    return {
      ...base,
      placed: resolveResidualOverlaps(updated, terrain, itemsByOffer),
      advisorMode: "onnx",
    };
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("ONNX layout fallback -> rules:", err);
    }
    return base;
  }
}