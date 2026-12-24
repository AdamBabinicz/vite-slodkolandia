import {
  type ResolvedConfiguratorItem,
  TERRAIN_RULES,
} from "@/data/configuratorAssets";

export type LayoutStyle = "family" | "compact" | "throughput";
export type EntranceSide = "bottom" | "top" | "left" | "right";
export type PowerCorner = "left" | "right" | "top" | "bottom";

export interface LayoutContext {
  style: LayoutStyle;
  entrance: EntranceSide;
  powerCorner: PowerCorner;
}

export const DEFAULT_LAYOUT_CONTEXT: LayoutContext = {
  style: "family",
  entrance: "bottom",
  powerCorner: "left",
};

export interface TerrainInput {
  widthM: number;
  depthM: number;
}

export interface PlacedItem {
  instanceId: string;
  offerId: string;
  category: ResolvedConfiguratorItem["category"];
  renderKind: NonNullable<ResolvedConfiguratorItem["renderKind"]>;
  labelKey: string;
  xNorm: number; // 0..1 relative to terrain width (center)
  yNorm: number; // 0..1 relative to ground depth (bottom edge: 0=horizon, 1=front)
  widthM: number;
  depthM: number;
  heightM: number;
  rotationDeg?: 0 | 90;
  layerOrder: number;
  src: string;
  fallbackSrc: string;
}

export type LayoutWarningCode =
  | "TERRAIN_TOO_SMALL"
  | "TABLES_EXCEED_TENT"
  | "CHAIRS_EXCEED_TENT"
  | "TABLES_WITHOUT_TENT"
  | "OVERFLOW_ITEMS"
  | "INDOOR_ITEM_WITH_OUTDOOR";

export interface LayoutWarning {
  code: LayoutWarningCode;
  detail?: number;
}

export type SceneType = "outdoor" | "indoor" | "mixed";

export interface LayoutResult {
  placed: PlacedItem[];
  warnings: LayoutWarning[];
  fitsTerrain: boolean;
  usedAreaM2: number;
  terrainAreaM2: number;
  advisorMode: "rules" | "onnx";
  sceneType: SceneType;
  layoutScore?: number;
  fitProb?: number;
  fallbackReason?: "too_many_items" | "model_unavailable";
  context?: LayoutContext;
}

export interface LayoutAdvisor {
  readonly mode: "rules" | "onnx";
  plan(
    items: ResolvedConfiguratorItem[],
    quantities: Record<string, number>,
    terrain: TerrainInput
  ): LayoutResult;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const ruleBasedLayoutAdvisor: LayoutAdvisor = {
  mode: "rules",
  plan(items, quantities, terrain) {
    const terrainW = Math.max(TERRAIN_RULES.minTerrainWidthM, terrain.widthM);
    const terrainD = Math.max(TERRAIN_RULES.minTerrainDepthM, terrain.depthM);
    const terrainAreaM2 = Math.round(terrainW * terrainD * 10) / 10;

    const warnings: LayoutWarning[] = [];

    let totalMaxTables = 0;
    let totalMaxChairs = 0;
    let tentCount = 0;
    let tableCount = 0;
    let chairCount = 0;
    let hasOutdoorOnly = false;
    let hasIndoorOnly = false;

    for (const item of items) {
      const qty = Math.max(0, quantities[item.offerId] || 0);
      if (qty === 0) continue;
      if (item.venue === "outdoor") hasOutdoorOnly = true;
      if (item.venue === "indoor") hasIndoorOnly = true;

      if (item.category === "tent") {
        tentCount += qty;
        totalMaxTables += (item.maxTablesInside || 0) * qty;
        totalMaxChairs += (item.maxChairsInside || 0) * qty;
      } else if (item.offerId === "stoly-krzesla-obrusy-item-0") {
        tableCount += qty;
      } else if (item.offerId === "stoly-krzesla-obrusy-item-1") {
        chairCount += qty;
      }
    }

    const sceneType: SceneType =
      hasIndoorOnly && hasOutdoorOnly
        ? "mixed"
        : hasIndoorOnly
          ? "indoor"
          : "outdoor";

    if (sceneType === "mixed") {
      warnings.push({ code: "INDOOR_ITEM_WITH_OUTDOOR" });
    }
    if (tentCount === 0 && tableCount > 0) {
      warnings.push({ code: "TABLES_WITHOUT_TENT" });
    } else if (tentCount > 0 && tableCount > totalMaxTables) {
      warnings.push({ code: "TABLES_EXCEED_TENT", detail: totalMaxTables });
    }
    if (tentCount > 0 && chairCount > totalMaxChairs) {
      warnings.push({ code: "CHAIRS_EXCEED_TENT", detail: totalMaxChairs });
    }

    const MAX_CANVAS_ITEMS = 60;
    const expandable: { item: ResolvedConfiguratorItem; idx: number }[] = [];
    let usedAreaM2 = 0;
    let overflow = false;
    let remainingOverflowTables =
      tentCount > 0 && tableCount > totalMaxTables ? tableCount - totalMaxTables : 0;

    for (const item of items) {
      const qty = Math.max(0, quantities[item.offerId] || 0);
      if (qty === 0) continue;

      const isIndoorExcludedFromOutdoor =
        sceneType === "mixed" && item.venue === "indoor";
      const isInsideTent = Boolean(item.insideTentPreferred && tentCount > 0);

      if (!isInsideTent && !isIndoorExcludedFromOutdoor && item.footprintM.widthM > 0) {
        usedAreaM2 +=
          (item.footprintM.widthM + item.safetyMarginM) *
          (item.footprintM.depthM + item.safetyMarginM) *
          qty;
      } else if (
        isInsideTent &&
        item.renderKind === "table" &&
        remainingOverflowTables > 0 &&
        item.footprintM.widthM > 0
      ) {
        const overflowQty = Math.min(qty, remainingOverflowTables);
        usedAreaM2 +=
          (item.footprintM.widthM + item.safetyMarginM) *
          (item.footprintM.depthM + item.safetyMarginM) *
          overflowQty;
        remainingOverflowTables -= overflowQty;
      }

      if (!item.placedOnCanvas || !item.renderKind) continue;
      if (isIndoorExcludedFromOutdoor) continue;
      if (isInsideTent && item.renderKind === "table") continue;

      const pushLimit = Math.min(qty, MAX_CANVAS_ITEMS);
      if (qty > MAX_CANVAS_ITEMS) overflow = true;
      for (let i = 0; i < pushLimit; i++) {
        expandable.push({ item, idx: i });
      }
    }

    usedAreaM2 = Math.round(usedAreaM2 * 10) / 10;

    const priority: Record<ResolvedConfiguratorItem["category"], number> = {
      tent: 1,
      inflatable: 2,
      furniture: 3,
      food: 4,
      addon: 5,
      service: 6,
    };
    expandable.sort((a, b) => priority[a.item.category] - priority[b.item.category]);
    if (expandable.length > MAX_CANVAS_ITEMS) {
      overflow = true;
      expandable.length = MAX_CANVAS_ITEMS;
    }

    const backRow = expandable.filter(
      (e) => e.item.category === "tent" || e.item.category === "inflatable"
    );
    const frontRow = expandable.filter(
      (e) => e.item.category !== "tent" && e.item.category !== "inflatable"
    );

    const getOrientedDims = (item: ResolvedConfiguratorItem) => {
      const w0 = item.footprintM.widthM;
      const d0 = item.footprintM.depthM;
      const fitsNormal = w0 <= terrainW && d0 <= terrainD;
      const fitsRotated = d0 <= terrainW && w0 <= terrainD;
      if (!fitsNormal && fitsRotated) {
        return { w: d0, d: w0, rotationDeg: 90 as const };
      }
      return { w: w0, d: d0, rotationDeg: 0 as const };
    };

    const placed: PlacedItem[] = [];

    const placeBand = (
      row: typeof expandable,
      yBase: number,
      bandTopFrac: number,
      bandBotFrac: number
    ) => {
      if (row.length === 0) return;
      const gapM = terrainW < 10 ? 0.45 : 0.9;
      const usableW = Math.max(2, terrainW * 0.92);

      type Entry = { item: ResolvedConfiguratorItem; idx: number; w: number; d: number; rotationDeg: 0 | 90 };
      const entries: Entry[] = row.map(({ item, idx }) => {
        const dims = getOrientedDims(item);
        return { item, idx, ...dims };
      });

      const subRows: Entry[][] = [[]];
      let curW = 0;
      for (const entry of entries) {
        const need = entry.w + (subRows[subRows.length - 1].length > 0 ? gapM : 0);
        if (subRows[subRows.length - 1].length > 0 && curW + need > usableW) {
          subRows.push([entry]);
          curW = entry.w;
          overflow = true;
        } else {
          subRows[subRows.length - 1].push(entry);
          curW += need;
        }
      }

      const rowMaxDepths = subRows.map((sr) => Math.max(...sr.map((e) => e.d)));
      const rowGapM = Math.min(0.8, Math.max(0.35, terrainD * 0.04));
      const bandTopM = bandTopFrac * terrainD;
      const bandBotM = bandBotFrac * terrainD;
      const bandHeightM = Math.max(1, bandBotM - bandTopM);
      const totalRowsH =
        rowMaxDepths.reduce((a, b) => a + b, 0) + rowGapM * Math.max(0, subRows.length - 1);
      if (totalRowsH > bandHeightM) overflow = true;

      let cursorYM = bandTopM + Math.max(0, (bandHeightM - totalRowsH) / 2);

      subRows.forEach((sr, rIdx) => {
        const rowW = sr.reduce((acc, e) => acc + e.w, 0) + gapM * Math.max(0, sr.length - 1);
        if (rowW > terrainW) overflow = true;
        const rowD = rowMaxDepths[rIdx];
        const centerYM = subRows.length === 1 ? yBase * terrainD - rowD / 2 : cursorYM + rowD / 2;
        cursorYM += rowD + rowGapM;

        let cursorXM = -rowW / 2;
        for (const e of sr) {
          const centerXM = cursorXM + e.w / 2;
          cursorXM += e.w + gapM;

          const xNorm =
            e.w >= terrainW
              ? 0.5
              : clamp(0.5 + centerXM / terrainW, e.w / (2 * terrainW), 1 - e.w / (2 * terrainW));
          const frontYM = centerYM + e.d / 2;
          const yNorm =
            e.d >= terrainD ? 1.0 : clamp(frontYM / terrainD, e.d / terrainD, 1.0);

          placed.push({
            instanceId: `${e.item.offerId}-${e.idx}`,
            offerId: e.item.offerId,
            category: e.item.category,
            renderKind: e.item.renderKind!,
            labelKey: e.item.labelKey,
            xNorm,
            yNorm,
            widthM: e.w,
            depthM: e.d,
            heightM: e.item.heightM,
            rotationDeg: e.rotationDeg,
            layerOrder: e.item.layerOrder,
            src: e.item.fallbackSrc,
            fallbackSrc: e.item.fallbackSrc,
          });
        }
      });
    };

    const hasFront = frontRow.length > 0;
    const hasBack = backRow.length > 0;
    placeBand(backRow, 0.36, 0.05, hasFront ? 0.56 : 0.95);
    placeBand(
      frontRow,
      sceneType === "indoor" ? 0.84 : 0.72,
      hasBack ? 0.58 : 0.08,
      0.95
    );

    const fitsTerrain = usedAreaM2 <= terrainAreaM2 * 0.92 && !overflow;
    if (!fitsTerrain) {
      warnings.push({ code: "TERRAIN_TOO_SMALL" });
    }
    if (overflow) {
      warnings.push({ code: "OVERFLOW_ITEMS" });
    }

    return {
      placed,
      warnings,
      fitsTerrain,
      usedAreaM2,
      terrainAreaM2,
      advisorMode: "rules",
      sceneType,
    };
  },
};
