import type * as OrtModule from "onnxruntime-web/wasm";
import type { ResolvedConfiguratorItem } from "@/data/configuratorAssets";
import {
  DEFAULT_LAYOUT_CONTEXT,
  ruleBasedLayoutAdvisor,
  type EntranceSide,
  type LayoutContext,
  type LayoutResult,
  type LayoutStyle,
  type PlacedItem,
  type PowerCorner,
  type SceneType,
  type TerrainInput,
} from "./layoutAdvisor";

const MODEL_URL = "/models/layout_model_v2.onnx?v=2.1";
const ORT_WASM_CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const MAX_SLOTS = 16;
const SLOT_FEAT_DIM = 30;
const MAX_TERRAIN_M = 120.0;
const LOG_MAX_TERRAIN = Math.log1p(MAX_TERRAIN_M);

const CAT_INDEX: Record<string, number> = {
  tent: 0,
  inflatable: 1,
  furniture: 2,
  food: 3,
};

const SCENE_INDEX: Record<SceneType, number> = {
  outdoor: 0,
  indoor: 1,
  mixed: 2,
};

const STYLE_INDEX: Record<LayoutStyle, number> = {
  family: 0,
  compact: 1,
  throughput: 2,
};

export const ENTRANCE_COORDS: Record<EntranceSide, [number, number]> = {
  bottom: [0.5, 1.0],
  top: [0.5, 0.0],
  left: [0.0, 0.5],
  right: [1.0, 0.5],
};

export const POWER_COORDS: Record<PowerCorner, [number, number]> = {
  left: [0.0, 0.22],
  right: [1.0, 0.22],
  top: [0.22, 0.0],
  bottom: [0.22, 1.0],
};

let ortRef: typeof OrtModule | null = null;
let sessionPromise: Promise<OrtModule.InferenceSession> | null = null;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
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

function encodeScenarioV2(
  placed: PlacedItem[],
  terrain: TerrainInput,
  sceneType: SceneType,
  ctx: LayoutContext,
  itemsByOffer: Map<string, ResolvedConfiguratorItem>
): { sorted: PlacedItem[]; features: Float32Array; canRotFlags: boolean[] } {
  const sorted = [...placed]
    .sort((a, b) => {
      const ca = CAT_INDEX[a.category] ?? 3;
      const cb = CAT_INDEX[b.category] ?? 3;
      if (ca !== cb) return ca - cb;
      if (b.widthM !== a.widthM) return b.widthM - a.widthM;
      return a.offerId.localeCompare(b.offerId);
    })
    .slice(0, MAX_SLOTS);

  const catCounts: Record<string, number> = {};
  for (const it of sorted) {
    catCounts[it.category] = (catCounts[it.category] || 0) + 1;
  }
  const catSeen: Record<string, number> = {};

  const tw = Math.max(4, terrain.widthM);
  const td = Math.max(4, terrain.depthM);
  const minDim = Math.max(4, Math.min(tw, td));
  const logTw = clamp(Math.log1p(tw) / LOG_MAX_TERRAIN, 0, 1);
  const logTd = clamp(Math.log1p(td) / LOG_MAX_TERRAIN, 0, 1);
  const aspect = clamp(tw / Math.max(1, td) / 4.0, 0, 1);
  const nNorm = clamp(sorted.length / MAX_SLOTS, 0, 1);
  const sceneIdx = SCENE_INDEX[sceneType] ?? 0;
  const styleIdx = STYLE_INDEX[ctx.style] ?? 0;
  const [entX, entY] = ENTRANCE_COORDS[ctx.entrance] ?? ENTRANCE_COORDS.bottom;
  const [pwrX, pwrY] = POWER_COORDS[ctx.powerCorner] ?? POWER_COORDS.left;

  const features = new Float32Array(MAX_SLOTS * SLOT_FEAT_DIM);
  const canRotFlags: boolean[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const it = sorted[i];
    const meta = itemsByOffer.get(it.offerId);
    const margin = meta?.safetyMarginM ?? 0.5;
    const catIdx = CAT_INDEX[it.category] ?? 3;
    const r = catSeen[it.category] || 0;
    catSeen[it.category] = r + 1;
    const totalInCat = catCounts[it.category] || 1;
    const rank = totalInCat > 1 ? r / (totalInCat - 1) : 0.5;

    const baseW = meta?.footprintM.widthM ?? it.widthM;
    const baseD = meta?.footprintM.depthM ?? it.depthM;
    const canRot = Math.abs(baseW - baseD) >= 0.4;
    const needsPwr = it.category === "inflatable" || it.category === "food";
    const isQueue = it.offerId === "wata-cukrowa" || it.offerId === "popcorn";
    const isIndoorOnly = meta?.venue === "indoor";
    canRotFlags.push(canRot);

    const base = i * SLOT_FEAT_DIM;
    features[base + 0] = 1.0;
    features[base + 1] = logTw;
    features[base + 2] = logTd;
    features[base + 3] = aspect;
    features[base + 4] = clamp(baseW / tw, 0, 1);
    features[base + 5] = clamp(baseD / td, 0, 1);
    features[base + 6] = clamp(baseD / tw, 0, 1);
    features[base + 7] = clamp(baseW / td, 0, 1);
    features[base + 8] = clamp(it.heightM / 5.0, 0, 1);
    features[base + 9] = clamp(margin / minDim, 0, 1);
    features[base + 10] = canRot ? 1.0 : 0.0;
    features[base + 11] = needsPwr ? 1.0 : 0.0;
    features[base + 12] = isQueue ? 1.0 : 0.0;
    features[base + 13] = isIndoorOnly ? 1.0 : 0.0;
    features[base + 14 + catIdx] = 1.0;
    features[base + 18 + sceneIdx] = 1.0;
    features[base + 21 + styleIdx] = 1.0;
    features[base + 24] = entX;
    features[base + 25] = entY;
    features[base + 26] = pwrX;
    features[base + 27] = pwrY;
    features[base + 28] = rank;
    features[base + 29] = nNorm;
  }

  return { sorted, features, canRotFlags };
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
  style: LayoutStyle,
  itemsByOffer: Map<string, ResolvedConfiguratorItem>
): PlacedItem[] {
  const tw = Math.max(4, terrain.widthM);
  const td = Math.max(4, terrain.depthM);
  const edgePad = style === "compact" ? 0.25 : style === "throughput" ? 0.4 : 0.45;
  const gapMult = style === "compact" ? 0.6 : style === "throughput" ? 1.0 : 1.15;
  const out = placed.map((p) => ({ ...p }));

  for (const p of out) {
    clampInsideTerrain(p, tw, td, edgePad);
  }

  const getGap = (a: PlacedItem, b: PlacedItem) => {
    const ma = itemsByOffer.get(a.offerId)?.safetyMarginM ?? 0.4;
    const mb = itemsByOffer.get(b.offerId)?.safetyMarginM ?? 0.4;
    return Math.min(0.85, 0.5 * (ma + mb) * gapMult);
  };

  for (let pass = 0; pass < 10; pass++) {
    let moved = false;
    const strict = pass < 6;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const gap = strict ? getGap(a, b) : 0.12;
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
        const dx = 0.5 * (bx0 + bx1) - 0.5 * (ax0 + ax1);
        const dy = 0.5 * (by0 + by1) - 0.5 * (ay0 + ay1);
        const ox = reqX - Math.abs(dx);
        const oy = reqY - Math.abs(dy);

        if (ox > 0.01 && oy > 0.01) {
          moved = true;
          const canSeparateX = a.widthM + b.widthM + gap <= tw;
          const canSeparateY = a.depthM + b.depthM + gap <= td;
          const pushX = canSeparateX && !canSeparateY ? true : !canSeparateX && canSeparateY ? false : ox <= oy;
          if (pushX) {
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
          clampInsideTerrain(a, tw, td, Math.min(0.25, edgePad));
          clampInsideTerrain(b, tw, td, Math.min(0.25, edgePad));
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
  terrain: TerrainInput,
  context: LayoutContext = DEFAULT_LAYOUT_CONTEXT
): Promise<LayoutResult> {
  const base = ruleBasedLayoutAdvisor.plan(items, quantities, terrain);
  if (base.placed.length === 0) return { ...base, context };
  if (base.placed.length > MAX_SLOTS) return { ...base, context, fallbackReason: "too_many_items" };

  try {
    const { ort, session } = await getSession();
    const itemsByOffer = new Map(items.map((it) => [it.offerId, it]));
    const { sorted, features, canRotFlags } = encodeScenarioV2(
      base.placed,
      terrain,
      base.sceneType,
      context,
      itemsByOffer
    );

    const inputTensor = new ort.Tensor("float32", features, [
      1,
      MAX_SLOTS,
      SLOT_FEAT_DIM,
    ]);
    const outputs = await session.run({ features: inputTensor });
    const coordsData = (outputs.coords ?? Object.values(outputs)[0]).data as Float32Array;
    const rotData = outputs.rot_logits?.data as Float32Array | undefined;
    const qualityData = outputs.quality?.data as Float32Array | undefined;

    const tw = Math.max(4, terrain.widthM);
    const td = Math.max(4, terrain.depthM);
    const updated: PlacedItem[] = sorted.map((it, i) => {
      const x = Number(coordsData[i * 2]);
      const y = Number(coordsData[i * 2 + 1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return it;

      const meta = itemsByOffer.get(it.offerId);
      const baseW = meta?.footprintM.widthM ?? it.widthM;
      const baseD = meta?.footprintM.depthM ?? it.depthM;
      const fitsNormal = baseW <= tw && baseD <= td;
      const fitsRotated = baseD <= tw && baseW <= td;
      const rotLogit = rotData ? Number(rotData[i]) : -8;
      const modelWantsRot =
        canRotFlags[i] && Number.isFinite(rotLogit) && sigmoid(rotLogit) > 0.5;
      const rotate90 =
        !fitsNormal && fitsRotated ? true : modelWantsRot && fitsRotated;

      return {
        ...it,
        xNorm: clamp(x, 0.0, 1.0),
        yNorm: clamp(y, 0.0, 1.0),
        widthM: rotate90 ? baseD : baseW,
        depthM: rotate90 ? baseW : baseD,
        rotationDeg: rotate90 ? 90 : 0,
      };
    });

    const resolved = resolveResidualOverlaps(updated, terrain, context.style, itemsByOffer);

    // Ukryj ocenę sprzed post-processingu, jeśli nadal występują kolizje lub wyjście poza teren
    let hasPhysicalIssue = false;
    for (let i = 0; i < resolved.length && !hasPhysicalIssue; i++) {
      const a = resolved[i];
      const ax0 = a.xNorm * tw - a.widthM / 2;
      const ax1 = ax0 + a.widthM;
      const ay1 = a.yNorm * td;
      const ay0 = ay1 - a.depthM;
      if (ax0 < -0.05 || ax1 > tw + 0.05 || ay0 < -0.05 || ay1 > td + 0.05) {
        hasPhysicalIssue = true;
        break;
      }
      for (let j = i + 1; j < resolved.length; j++) {
        const b = resolved[j];
        const bx0 = b.xNorm * tw - b.widthM / 2;
        const bx1 = bx0 + b.widthM;
        const by1 = b.yNorm * td;
        const by0 = by1 - b.depthM;
        if (Math.min(ax1, bx1) - Math.max(ax0, bx0) > 0.05 && Math.min(ay1, by1) - Math.max(ay0, by0) > 0.05) {
          hasPhysicalIssue = true;
          break;
        }
      }
    }

    const hasCapacityOrFitWarning = base.warnings.some(
      (w) =>
        w.code === "TABLES_EXCEED_TENT" ||
        w.code === "CHAIRS_EXCEED_TENT" ||
        w.code === "OVERFLOW_ITEMS" ||
        w.code === "TERRAIN_TOO_SMALL"
    );
    const hideQuality = hasPhysicalIssue || hasCapacityOrFitWarning;

    const rawLayoutScore =
      qualityData && Number.isFinite(Number(qualityData[0]))
        ? Math.round(clamp(Number(qualityData[0]), 0, 1) * 100)
        : undefined;
    const rawFitProb =
      qualityData && Number.isFinite(Number(qualityData[1]))
        ? Math.round(clamp(Number(qualityData[1]), 0, 1) * 100)
        : undefined;

    return {
      ...base,
      placed: resolved,
      advisorMode: "onnx",
      layoutScore: hideQuality ? undefined : rawLayoutScore,
      fitProb: hideQuality ? undefined : rawFitProb,
      context,
    };
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("ONNX v2 layout fallback -> rules:", err);
    }
    return { ...base, context, fallbackReason: "model_unavailable" };
  }
}
