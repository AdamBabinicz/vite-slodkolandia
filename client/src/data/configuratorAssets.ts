import { CATALOG_OFFERS, type CatalogOffer } from "./catalog";

export type ConfiguratorCategory =
  | "tent"
  | "furniture"
  | "inflatable"
  | "food"
  | "addon"
  | "service";

export type RenderKind = "tent" | "inflatable" | "food" | "table" | "chair";

export interface FootprintMeters {
  widthM: number;
  depthM: number;
}

export interface ConfiguratorAsset {
  offerId: string;
  category: ConfiguratorCategory;
  renderKind?: RenderKind;
  footprintM: FootprintMeters;
  heightM: number;
  safetyMarginM: number;
  layerOrder: number;
  thumbnailSrc: string;
  /** Docelowy przezroczysty wycinek .webp (opcjonalny na etapie MVP). */
  cutoutSrc?: string;
  /** Fallback do istniejącego prawdziwego zdjęcia .avif. */
  fallbackSrc: string;
  maxQty: number;
  defaultQty: number;
  seatsPerUnit?: number;
  maxTablesInside?: number;
  maxChairsInside?: number;
  placedOnCanvas: boolean;
  venue?: "outdoor" | "indoor" | "any";
  includesTable?: boolean;
  insideTentPreferred?: boolean;
  isFreeWithTent?: boolean;
  labelKey: string;
}

export interface ResolvedConfiguratorItem extends ConfiguratorAsset {
  offer: CatalogOffer;
}

export const TERRAIN_RULES = {
  minAspectRatio: 1.3,
  minWidthPx: 800,
  minTerrainWidthM: 4,
  maxTerrainWidthM: 120,
  minTerrainDepthM: 4,
  maxTerrainDepthM: 120,
  recommendedMarginM: 0.8,
} as const;

export const CONFIGURATOR_ASSETS: readonly ConfiguratorAsset[] = [
  {
    offerId: "namioty-imprezowe",
    category: "tent",
    renderKind: "tent",
    footprintM: { widthM: 6, depthM: 6 },
    heightM: 3.0,
    safetyMarginM: 0.5,
    layerOrder: 20,
    thumbnailSrc: "/img/konfigurator/thumb/namiot-6x6.avif",
    cutoutSrc: "/img/konfigurator/namiot-6x6.webp",
    fallbackSrc: "/img/n/1.avif",
    maxQty: 2,
    defaultQty: 0,
    seatsPerUnit: 30,
    maxTablesInside: 4,
    maxChairsInside: 30,
    placedOnCanvas: true,
    venue: "outdoor",
    labelKey: "configurator.items.tent6x6",
  },
  {
    offerId: "namioty-imprezowe-opt-2",
    category: "tent",
    renderKind: "tent",
    footprintM: { widthM: 6, depthM: 10 },
    heightM: 3.5,
    safetyMarginM: 0.5,
    layerOrder: 20,
    thumbnailSrc: "/img/konfigurator/thumb/namiot-6x10.avif",
    cutoutSrc: "/img/konfigurator/namiot-6x10.webp",
    fallbackSrc: "/img/n/32.avif",
    maxQty: 2,
    defaultQty: 0,
    seatsPerUnit: 60,
    maxTablesInside: 8,
    maxChairsInside: 60,
    placedOnCanvas: true,
    venue: "outdoor",
    labelKey: "configurator.items.tent6x10",
  },
  {
    offerId: "stoly-krzesla-obrusy-item-0",
    category: "furniture",
    renderKind: "table",
    footprintM: { widthM: 1.8, depthM: 0.75 },
    heightM: 0.75,
    safetyMarginM: 0.4,
    layerOrder: 30,
    thumbnailSrc: "/img/konfigurator/thumb/stol.avif",
    cutoutSrc: "/img/konfigurator/stol.webp",
    fallbackSrc: "/img/s/3.avif",
    maxQty: 20,
    defaultQty: 0,
    seatsPerUnit: 6,
    placedOnCanvas: true,
    insideTentPreferred: true,
    labelKey: "configurator.items.table",
  },
  {
    offerId: "stoly-krzesla-obrusy-item-1",
    category: "furniture",
    renderKind: "chair",
    footprintM: { widthM: 0.5, depthM: 0.5 },
    heightM: 0.85,
    safetyMarginM: 0.1,
    layerOrder: 35,
    thumbnailSrc: "/img/konfigurator/thumb/krzeslo.avif",
    cutoutSrc: "/img/konfigurator/krzeslo.webp",
    fallbackSrc: "/img/s/19.avif",
    maxQty: 120,
    defaultQty: 0,
    placedOnCanvas: false,
    insideTentPreferred: true,
    labelKey: "configurator.items.chair",
  },
  {
    offerId: "stoly-krzesla-obrusy-item-2",
    category: "addon",
    footprintM: { widthM: 0, depthM: 0 },
    heightM: 0,
    safetyMarginM: 0,
    layerOrder: 40,
    thumbnailSrc: "/img/konfigurator/thumb/obrus.avif",
    fallbackSrc: "/img/s/obrus.avif",
    maxQty: 20,
    defaultQty: 0,
    placedOnCanvas: false,
    insideTentPreferred: true,
    labelKey: "configurator.items.tablecloth",
  },
  {
    offerId: "stoly-krzesla-obrusy-item-5",
    category: "addon",
    footprintM: { widthM: 0, depthM: 0 },
    heightM: 0,
    safetyMarginM: 0,
    layerOrder: 42,
    thumbnailSrc: "/img/konfigurator/thumb/ogrzewanie.avif",
    fallbackSrc: "/img/s/ogrzewanie.avif",
    maxQty: 4,
    defaultQty: 0,
    placedOnCanvas: false,
    insideTentPreferred: true,
    labelKey: "configurator.items.heater",
  },
  {
    offerId: "dmuchane-atrakcje",
    category: "inflatable",
    renderKind: "inflatable",
    footprintM: { widthM: 6, depthM: 5 },
    heightM: 4.5,
    safetyMarginM: 1.0,
    layerOrder: 25,
    thumbnailSrc: "/img/konfigurator/thumb/dmuchaniec.avif",
    cutoutSrc: "/img/konfigurator/dmuchaniec.webp",
    fallbackSrc: "/img/d/1.avif",
    maxQty: 2,
    defaultQty: 0,
    placedOnCanvas: true,
    venue: "outdoor",
    labelKey: "configurator.items.inflatable",
  },
  {
    offerId: "wata-cukrowa",
    category: "food",
    renderKind: "food",
    footprintM: { widthM: 1.5, depthM: 1.0 },
    heightM: 1.4,
    safetyMarginM: 0.5,
    layerOrder: 50,
    thumbnailSrc: "/img/konfigurator/thumb/wata.avif",
    cutoutSrc: "/img/konfigurator/wata.webp",
    fallbackSrc: "/img/w/11-.avif",
    maxQty: 2,
    defaultQty: 0,
    placedOnCanvas: true,
    labelKey: "configurator.items.cottonCandy",
  },
  {
    offerId: "popcorn",
    category: "food",
    renderKind: "food",
    footprintM: { widthM: 1.5, depthM: 1.0 },
    heightM: 1.6,
    safetyMarginM: 0.5,
    layerOrder: 50,
    thumbnailSrc: "/img/konfigurator/thumb/popcorn.avif",
    cutoutSrc: "/img/konfigurator/popcorn.webp",
    fallbackSrc: "/img/p/1.avif",
    maxQty: 2,
    defaultQty: 0,
    placedOnCanvas: true,
    labelKey: "configurator.items.popcorn",
  },
  {
    offerId: "fontanna-czekoladowa",
    category: "food",
    renderKind: "food",
    footprintM: { widthM: 1.8, depthM: 1.0 },
    heightM: 1.5,
    safetyMarginM: 0.4,
    layerOrder: 55,
    thumbnailSrc: "/img/konfigurator/thumb/fontanna.avif",
    cutoutSrc: "/img/konfigurator/fontanna.webp",
    fallbackSrc: "/img/f/1.avif",
    maxQty: 2,
    defaultQty: 0,
    placedOnCanvas: true,
    venue: "indoor",
    includesTable: true,
    labelKey: "configurator.items.chocolateFountain",
  },
];

export function getResolvedConfiguratorItems(): ResolvedConfiguratorItem[] {
  const result: ResolvedConfiguratorItem[] = [];
  for (const asset of CONFIGURATOR_ASSETS) {
    const offer = CATALOG_OFFERS.find((o) => o.id === asset.offerId);
    if (!offer) continue;
    result.push({ ...asset, offer });
  }
  return result;
}
