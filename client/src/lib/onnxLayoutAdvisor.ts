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

function resolveResidualOverlaps(
  placed: PlacedItem[],
  terrain: TerrainInput,
  itemsByOffer: Map<string, ResolvedConfiguratorItem>
): PlacedItem[] {
  const tw = Math.max(4, terrain.widthM);
  const out = placed.map((p) => ({ ...p }));

  for (const band of ["back", "front"] as const) {
    const row = out
      .filter((p) =>
        band === "back"
          ? p.category === "tent" || p.category === "inflatable"
          : p.category !== "tent" && p.category !== "inflatable"
      )
      .sort((a, b) => a.xNorm - b.xNorm);

    for (let i = 0; i < row.length - 1; i++) {
      const a = row[i];
      const b = row[i + 1];
      if (Math.abs(a.yNorm - b.yNorm) > 0.14) continue;
      const ma = itemsByOffer.get(a.offerId)?.safetyMarginM ?? 0.5;
      const mb = itemsByOffer.get(b.offerId)?.safetyMarginM ?? 0.5;
      const minDx = Math.min(0.32, (0.5 * (a.widthM + ma + b.widthM + mb)) / tw + 0.02);
      const dx = b.xNorm - a.xNorm;
      if (dx < minDx) {
        const push = 0.5 * (minDx - dx);
        a.xNorm = clamp(a.xNorm - push, 0.1, 0.9);
        b.xNorm = clamp(b.xNorm + push, 0.1, 0.9);
      }
    }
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
        xNorm: clamp(x, 0.08, 0.92),
        yNorm: clamp(y, 0.2, 0.9),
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