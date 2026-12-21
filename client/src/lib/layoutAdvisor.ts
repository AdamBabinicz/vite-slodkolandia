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

    const expandable: { item: ResolvedConfiguratorItem; idx: number }[] = [];
    let usedAreaM2 = 0;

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
      }

      if (!item.placedOnCanvas || !item.renderKind) continue;
      if (isIndoorExcludedFromOutdoor) continue;
      if (isInsideTent && item.renderKind === "table") continue;

      for (let i = 0; i < qty; i++) {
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

    const backRow = expandable.filter(
      (e) => e.item.category === "tent" || e.item.category === "inflatable"
    );
    const frontRow = expandable.filter(
      (e) => e.item.category !== "tent" && e.item.category !== "inflatable"
    );

    const placed: PlacedItem[] = [];
    let overflow = false;

    const placeRow = (
      row: typeof expandable,
      yBase: number,
      rowDepthLimitM: number
    ) => {
      if (row.length === 0) return;
      const gapM = 0.9;
      const totalWidthM =
        row.reduce((acc, e) => acc + e.item.footprintM.widthM, 0) +
        gapM * (row.length - 1);

      if (totalWidthM > terrainW * 0.95) {
        overflow = true;
      }

      const scaleFit = totalWidthM > terrainW * 0.92 ? (terrainW * 0.92) / totalWidthM : 1;
      let cursorM = -((totalWidthM * scaleFit) / 2);

      row.forEach(({ item, idx }) => {
        const w = item.footprintM.widthM;
        const d = item.footprintM.depthM;
        if (d > rowDepthLimitM && d > terrainD * 0.95) {
          overflow = true;
        }
        const centerM = cursorM + (w * scaleFit) / 2;
        cursorM += (w + gapM) * scaleFit;

        placed.push({
          instanceId: `${item.offerId}-${idx}`,
          offerId: item.offerId,
          category: item.category,
          renderKind: item.renderKind!,
          labelKey: item.labelKey,
          xNorm: clamp(0.5 + centerM / terrainW, 0.1, 0.9),
          yNorm: yBase,
          widthM: w,
          depthM: d,
          heightM: item.heightM,
          layerOrder: item.layerOrder,
          src: item.fallbackSrc,
          fallbackSrc: item.fallbackSrc,
        });
      });
    };

    placeRow(backRow, 0.36, terrainD * 0.6);
    placeRow(frontRow, sceneType === "indoor" ? 0.84 : 0.72, terrainD * 0.4);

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
