import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useLocation } from "wouter";
import {
  Camera,
  CheckCircle2,
  Download,
  ImagePlus,
  MapPin,
  Minus,
  Move,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useLanguage } from "@/hooks/useLanguage";
import {
  checkServiceArea,
  estimateServiceQuote,
} from "@/data/catalog";
import {
  getResolvedConfiguratorItems,
  TERRAIN_RULES,
} from "@/data/configuratorAssets";
import {
  DEFAULT_LAYOUT_CONTEXT,
  ruleBasedLayoutAdvisor,
  type EntranceSide,
  type LayoutContext,
  type LayoutStyle,
  type PlacedItem,
  type PowerCorner,
  type LayoutWarning,
  type SceneType,
} from "@/lib/layoutAdvisor";
import type {
  FloorPlanBox,
  InteriorStats,
} from "@/lib/floorPlanRenderer";
type FloorPlanMod = typeof import("@/lib/floorPlanRenderer");
import { getInternalRoutePath, PAGE_KEYS } from "@/config/paths";

export const CONFIG_DRAFT_STORAGE_KEY = "slodkolandia_config_draft";

type WizardStep = 1 | 2 | 3;

interface TerrainPhoto {
  url: string;
  img: HTMLImageElement;
  widthPx: number;
  heightPx: number;
  name: string;
}

const WIZARD_STATE_KEY = "slodkolandia_wizard_state_v1";
const MAX_ITEM_QTY = 9999;

interface SavedWizardState {
  step: WizardStep;
  quantities: Record<string, number>;
  freeGrass: boolean;
  freeLighting: boolean;
  cityInput: string;
  terrainWidthRaw: string;
  terrainDepthRaw: string;
  placedItems: PlacedItem[];
  layoutWarnings: LayoutWarning[];
  usedAreaM2: number;
  terrainAreaM2: number;
  advisorMode: "rules" | "onnx";
  sceneType: SceneType;
  layoutContext: LayoutContext;
  layoutScore: number | null;
  fitProb: number | null;
  selectedId: string | null;
  showLabels: boolean;
}

let cachedWizardPhoto: TerrainPhoto | null = null;
let cachedWizardPhotoScene: { label: "indoor" | "outdoor" | "uncertain"; indoorPct: number; outdoorPct: number } | null = null;

const VALID_WARNING_CODES = new Set<string>([
  "TERRAIN_TOO_SMALL",
  "TABLES_EXCEED_TENT",
  "CHAIRS_EXCEED_TENT",
  "TABLES_WITHOUT_TENT",
  "OVERFLOW_ITEMS",
  "INDOOR_ITEM_WITH_OUTDOOR",
]);
const VALID_STYLES = new Set<string>(["family", "compact", "throughput"]);
const VALID_SIDES = new Set<string>(["bottom", "top", "left", "right"]);

function isValidPlacedItem(v: unknown): v is PlacedItem {
  if (!v || typeof v !== "object") return false;
  const it = v as Record<string, unknown>;
  return (
    typeof it.instanceId === "string" &&
    typeof it.offerId === "string" &&
    typeof it.category === "string" &&
    typeof it.renderKind === "string" &&
    typeof it.labelKey === "string" &&
    typeof it.src === "string" &&
    typeof it.fallbackSrc === "string" &&
    typeof it.xNorm === "number" && Number.isFinite(it.xNorm) && it.xNorm >= 0 && it.xNorm <= 1 &&
    typeof it.yNorm === "number" && Number.isFinite(it.yNorm) && it.yNorm >= 0 && it.yNorm <= 1 &&
    typeof it.widthM === "number" && Number.isFinite(it.widthM) && it.widthM > 0 &&
    typeof it.depthM === "number" && Number.isFinite(it.depthM) && it.depthM > 0 &&
    typeof it.heightM === "number" && Number.isFinite(it.heightM) && it.heightM >= 0 &&
    typeof it.layerOrder === "number" && Number.isFinite(it.layerOrder) &&
    (it.rotationDeg === undefined || it.rotationDeg === 0 || it.rotationDeg === 90)
  );
}

function isValidLayoutWarning(v: unknown): v is LayoutWarning {
  if (!v || typeof v !== "object") return false;
  const w = v as Record<string, unknown>;
  return (
    typeof w.code === "string" &&
    VALID_WARNING_CODES.has(w.code) &&
    (w.detail === undefined || (typeof w.detail === "number" && Number.isFinite(w.detail)))
  );
}

function sanitizeLayoutContext(raw: unknown): LayoutContext {
  if (!raw || typeof raw !== "object") return DEFAULT_LAYOUT_CONTEXT;
  const c = raw as Record<string, unknown>;
  return {
    style: typeof c.style === "string" && VALID_STYLES.has(c.style)
      ? (c.style as LayoutContext["style"])
      : DEFAULT_LAYOUT_CONTEXT.style,
    entrance: typeof c.entrance === "string" && VALID_SIDES.has(c.entrance)
      ? (c.entrance as LayoutContext["entrance"])
      : DEFAULT_LAYOUT_CONTEXT.entrance,
    powerCorner: typeof c.powerCorner === "string" && VALID_SIDES.has(c.powerCorner)
      ? (c.powerCorner as LayoutContext["powerCorner"])
      : DEFAULT_LAYOUT_CONTEXT.powerCorner,
  };
}

function loadWizardState(): Partial<SavedWizardState> | null {
  try {
    const raw = sessionStorage.getItem(WIZARD_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Partial<SavedWizardState>)
      : null;
  } catch {
    return null;
  }
}

export default function Konfigurator() {
  const { language, t } = useLanguage();
  const unitText = (code: string) => code === "HUR" ? t("configurator.unit.hur") : code === "C62" ? t("configurator.unit.c62") : t("configurator.unit.e48"); 
  const [, navigate] = useLocation();

  const items = useMemo(() => getResolvedConfiguratorItems(), []);

  const [saved] = useState<Partial<SavedWizardState> | null>(() => loadWizardState());
  const [step, setStep] = useState<WizardStep>(() =>
    saved?.step === 1 || saved?.step === 2 || saved?.step === 3 ? saved.step : 1
  );
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const item of items) init[item.offerId] = item.defaultQty;
    if (saved?.quantities && typeof saved.quantities === "object" && !Array.isArray(saved.quantities)) {
      for (const item of items) {
        const val = (saved.quantities as Record<string, unknown>)[item.offerId];
        if (typeof val === "number" && Number.isFinite(val)) {
          init[item.offerId] = Math.max(0, Math.min(MAX_ITEM_QTY, Math.round(val)));
        }
      }
    }
    return init;
  });
  const [freeGrass, setFreeGrass] = useState(() =>
    typeof saved?.freeGrass === "boolean" ? saved.freeGrass : true
  );
  const [freeLighting, setFreeLighting] = useState(() =>
    typeof saved?.freeLighting === "boolean" ? saved.freeLighting : true
  );
  const [cityInput, setCityInput] = useState(() =>
    typeof saved?.cityInput === "string" ? saved.cityInput : ""
  );

  const [terrainWidthRaw, setTerrainWidthRaw] = useState(() =>
    typeof saved?.terrainWidthRaw === "string" ? saved.terrainWidthRaw : "14"
  );
  const [terrainDepthRaw, setTerrainDepthRaw] = useState(() =>
    typeof saved?.terrainDepthRaw === "string" ? saved.terrainDepthRaw : "10"
  );
  const [photo, setPhoto] = useState<TerrainPhoto | null>(() => cachedWizardPhoto);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoScene, setPhotoScene] = useState<{ label: "indoor" | "outdoor" | "uncertain"; indoorPct: number; outdoorPct: number } | null>(() => cachedWizardPhotoScene);
  const [photoSceneLoading, setPhotoSceneLoading] = useState(false);
  const [photoSceneFailed, setPhotoSceneFailed] = useState(false);
  const sceneRunIdRef = useRef(0);
  const [fitError, setFitError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [placedItems, setPlacedItems] = useState<PlacedItem[]>(() =>
    Array.isArray(saved?.placedItems) ? saved.placedItems.filter(isValidPlacedItem) : []
  );
  const [layoutWarnings, setLayoutWarnings] = useState<LayoutWarning[]>(() =>
    Array.isArray(saved?.layoutWarnings) ? saved.layoutWarnings.filter(isValidLayoutWarning) : []
  );
  const [usedAreaM2, setUsedAreaM2] = useState(() =>
    typeof saved?.usedAreaM2 === "number" && Number.isFinite(saved.usedAreaM2) && saved.usedAreaM2 >= 0
      ? saved.usedAreaM2
      : 0
  );
  const [terrainAreaM2, setTerrainAreaM2] = useState(() =>
    typeof saved?.terrainAreaM2 === "number" && Number.isFinite(saved.terrainAreaM2) && saved.terrainAreaM2 >= 0
      ? saved.terrainAreaM2
      : 0
  );
  const [advisorMode, setAdvisorMode] = useState<"rules" | "onnx">(() =>
    saved?.advisorMode === "onnx" ? "onnx" : "rules"
  );
  const [sceneType, setSceneType] = useState<SceneType>(() =>
    saved?.sceneType === "indoor" || saved?.sceneType === "outdoor" || saved?.sceneType === "mixed"
      ? saved.sceneType
      : "outdoor"
  );
  const [layoutContext, setLayoutContext] = useState<LayoutContext>(() =>
    sanitizeLayoutContext(saved?.layoutContext)
  );
  const [layoutScore, setLayoutScore] = useState<number | null>(() =>
    typeof saved?.layoutScore === "number" && Number.isFinite(saved.layoutScore) ? saved.layoutScore : null
  );
  const [fitProb, setFitProb] = useState<number | null>(() =>
    typeof saved?.fitProb === "number" && Number.isFinite(saved.fitProb) ? saved.fitProb : null
  );
  const [fallbackReason, setFallbackReason] = useState<"too_many_items" | "model_unavailable" | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const [floorPlanMod, setFloorPlanMod] = useState<FloorPlanMod | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    typeof saved?.selectedId === "string" ? saved.selectedId : null
  );
  const [showLabels, setShowLabels] = useState(() =>
    typeof saved?.showLabels === "boolean" ? saved.showLabels : true
  );


  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutRunIdRef = useRef(0);
  const renderedBoxesRef = useRef<FloorPlanBox[]>([]);
  const dragStateRef = useRef<{
    instanceId: string;
    offsetXNorm: number;
    offsetYNorm: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stepsBarRef = useRef<HTMLOListElement | null>(null);
  const step3PlanRef = useRef<HTMLDivElement | null>(null);
  const fitErrorRef = useRef<HTMLDivElement | null>(null);
  const prevStepRef = useRef<WizardStep>(step);

  const terrainWidthM = Number(terrainWidthRaw.replace(",", "."));
  const terrainDepthM = Number(terrainDepthRaw.replace(",", "."));
  const dimensionsValid =
    Number.isFinite(terrainWidthM) &&
    Number.isFinite(terrainDepthM) &&
    terrainWidthM >= TERRAIN_RULES.minTerrainWidthM &&
    terrainWidthM <= TERRAIN_RULES.maxTerrainWidthM &&
    terrainDepthM >= TERRAIN_RULES.minTerrainDepthM &&
    terrainDepthM <= TERRAIN_RULES.maxTerrainDepthM;

  const selections = useMemo(
    () =>
      items
        .filter((it) => (quantities[it.offerId] || 0) > 0)
        .map((it) => ({
          offerId: it.offerId,
          quantity: quantities[it.offerId] || 0,
        })),
    [items, quantities]
  );

  const isIndoorOnly = useMemo(() => { const sel = items.filter((it) => (quantities[it.offerId] || 0) > 0); return sel.some((it) => it.venue === "indoor") && !sel.some((it) => it.venue === "outdoor"); }, [items, quantities]); const hasTent = useMemo(
    () =>
      items.some(
        (it) => it.category === "tent" && (quantities[it.offerId] || 0) > 0
      ),
    [items, quantities]
  );

  const quote = useMemo(
    () =>
      estimateServiceQuote(selections, {
        location: cityInput.trim() || undefined,
      }),
    [selections, cityInput]
  );

  const areaPreview = useMemo(
    () => checkServiceArea({ location: cityInput.trim() || undefined }),
    [cityInput]
  );

  const itemLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const it of items) {
      map[it.labelKey] = t(it.labelKey, undefined, it.offer.titleKey);
    }
    return map;
  }, [items, t]);

  const setExactQty = (offerId: string, raw: string) => {
    const digitsOnly = raw.replace(/\D+/g, "");
    if (digitsOnly === "") {
      setQtyDrafts((prev) => ({ ...prev, [offerId]: "" }));
      setQuantities((prev) => ({ ...prev, [offerId]: 0 }));
      return;
    }
    const normalized = digitsOnly.replace(/^0+(?=\d)/, "");
    const parsed = Number.parseInt(normalized, 10);
    const next = Number.isFinite(parsed) ? Math.max(0, Math.min(MAX_ITEM_QTY, parsed)) : 0;
    setQtyDrafts((prev) => ({ ...prev, [offerId]: String(next) }));
    setQuantities((prev) => ({ ...prev, [offerId]: next }));
  };
  const clearQtyDraft = (offerId: string) => {
    setQtyDrafts((prev) => {
      if (!(offerId in prev)) return prev;
      const copy = { ...prev };
      delete copy[offerId];
      return copy;
    });
  };
  const updateQty = (offerId: string, delta: number) => {
    clearQtyDraft(offerId);
    setQuantities((prev) => {
      const next = Math.max(0, Math.min(MAX_ITEM_QTY, (prev[offerId] || 0) + delta));
      return { ...prev, [offerId]: next };
    });
  };

  const handleTerrainFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setPhotoError(t("configurator.errors.notImage"));
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        if (img.naturalWidth < TERRAIN_RULES.minWidthPx) {
          URL.revokeObjectURL(objectUrl);
          setPhotoError(t("configurator.errors.tooNarrow", { width: img.naturalWidth, minWidth: TERRAIN_RULES.minWidthPx }));
          return;
        }
        if (ratio < TERRAIN_RULES.minAspectRatio) {
          URL.revokeObjectURL(objectUrl);
          setPhotoError(t("configurator.errors.notHorizontal", { minRatio: TERRAIN_RULES.minAspectRatio, ratio: ratio.toFixed(2) }));
          return;
        }
        setPhoto((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return {
            url: objectUrl,
            img,
            widthPx: img.naturalWidth,
            heightPx: img.naturalHeight,
            name: file.name || "terrain.jpg",
          };
        });
        setPhotoError(null);
        setPhotoScene(null);
        setPhotoSceneFailed(false);
        setPhotoSceneLoading(true);
        const sRunId = ++sceneRunIdRef.current;
        void import("@/lib/sceneClassifier")
          .then(({ classifyTerrainPhoto }) => classifyTerrainPhoto(img))
          .then((res) => {
            if (sceneRunIdRef.current !== sRunId) return;
            setPhotoScene(res);
          })
          .catch(() => {
            if (sceneRunIdRef.current !== sRunId) return;
            setPhotoScene(null);
            setPhotoSceneFailed(true);
          })
          .finally(() => {
            if (sceneRunIdRef.current !== sRunId) return;
            setPhotoSceneLoading(false);
          });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setPhotoError(t("configurator.errors.readFailed"));
      };
      img.src = objectUrl;
    },
    [t]
  );

  // Obsługa wklejenia zdjęcia przez Ctrl+V w Kroku 2
  useEffect(() => {
    if (step !== 2) return;
    const onPaste = (e: ClipboardEvent) => {
      const clipItems = e.clipboardData?.items;
      if (!clipItems) return;
      for (const ci of Array.from(clipItems)) {
        if (ci.type.startsWith("image/")) {
          const blob = ci.getAsFile();
          if (blob) {
            e.preventDefault();
            handleTerrainFile(blob);
          }
          break;
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [step, handleTerrainFile]);

  // Zachowanie zdjęcia i wyniku klasyfikatora w pamięci podczas zmiany języka (blob zwalniany przy podmianie pliku)
  useEffect(() => {
    cachedWizardPhoto = photo;
    cachedWizardPhotoScene = photoScene;
  }, [photo, photoScene]);

  // Zapis stanu kreatora w sessionStorage (przetrwa zmianę języka i odświeżenie karty)
  useEffect(() => {
    try {
      const payload: SavedWizardState = {
        step,
        quantities,
        freeGrass,
        freeLighting,
        cityInput,
        terrainWidthRaw,
        terrainDepthRaw,
        placedItems,
        layoutWarnings,
        usedAreaM2,
        terrainAreaM2,
        advisorMode,
        sceneType,
        layoutContext,
        layoutScore,
        fitProb,
        selectedId,
        showLabels,
      };
      sessionStorage.setItem(WIZARD_STATE_KEY, JSON.stringify(payload));
    } catch {
      // tryb prywatny / brak miejsca
    }
  }, [
    step,
    quantities,
    freeGrass,
    freeLighting,
    cityInput,
    terrainWidthRaw,
    terrainDepthRaw,
    placedItems,
    layoutWarnings,
    usedAreaM2,
    terrainAreaM2,
    advisorMode,
    sceneType,
    layoutContext,
    layoutScore,
    fitProb,
    selectedId,
    showLabels,
  ]);

  // Leniwe ładowanie silnika planu 2D (prefetch w Kroku 2, gotowy natychmiast w Kroku 3)
  useEffect(() => {
    if ((step !== 2 && step !== 3) || floorPlanMod) return;
    let active = true;
    void import("@/lib/floorPlanRenderer").then((mod) => {
      if (active) setFloorPlanMod(mod);
    });
    return () => {
      active = false;
    };
  }, [step, floorPlanMod]);

  // Śledzenie motywu jasny/ciemny dla planu 2D
  useEffect(() => {
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  const interiorStats = useMemo<InteriorStats>(() => {
    let tableCount = 0;
    let chairCount = 0;
    let maxTablesInTents = 0;
    let maxChairsInTents = 0;
    for (const it of items) {
      const q = quantities[it.offerId] || 0;
      if (it.renderKind === "table") tableCount += q;
      if (it.renderKind === "chair") chairCount += q;
      if (it.category === "tent") {
        maxTablesInTents += (it.maxTablesInside || 0) * q;
        maxChairsInTents += (it.maxChairsInside || 0) * q;
      }
    }
    const hasT = maxTablesInTents > 0;
    return {
      tableCount,
      chairCount,
      maxTablesInTents,
      maxChairsInTents,
      overflowTables: hasT ? Math.max(0, tableCount - maxTablesInTents) : 0,
      overflowChairs: hasT ? Math.max(0, chairCount - maxChairsInTents) : 0,
    };
  }, [items, quantities]);

  const computeLayout = useCallback(() => {
    if (!dimensionsValid) return;
    const runId = ++layoutRunIdRef.current;
    const terrain = { widthM: terrainWidthM, depthM: terrainDepthM };
    const base = ruleBasedLayoutAdvisor.plan(items, quantities, terrain);
    setPlacedItems(base.placed);
    setLayoutWarnings(base.warnings);
    setUsedAreaM2(base.usedAreaM2);
    setTerrainAreaM2(base.terrainAreaM2);
    setAdvisorMode(base.advisorMode);
    setSceneType(base.sceneType);
    setLayoutScore(null);
    setFitProb(null);
    setFallbackReason(null);
    setSelectedId(null);
    void import("@/lib/onnxLayoutAdvisor")
      .then(({ planWithOnnxLayoutAdvisor }) =>
        planWithOnnxLayoutAdvisor(items, quantities, terrain, layoutContext)
      )
      .then((res) => {
        if (layoutRunIdRef.current !== runId) return;
        setPlacedItems(res.placed);
        setLayoutWarnings(res.warnings);
        setUsedAreaM2(res.usedAreaM2);
        setTerrainAreaM2(res.terrainAreaM2);
        setAdvisorMode(res.advisorMode);
        setSceneType(res.sceneType);
        setLayoutScore(typeof res.layoutScore === "number" ? res.layoutScore : null);
        setFitProb(typeof res.fitProb === "number" ? res.fitProb : null);
        setFallbackReason(res.fallbackReason ?? null);
      })
      .catch(() => {
        // zostajemy przy natychmiastowym układzie z reguł
      });
  }, [items, quantities, terrainWidthM, terrainDepthM, dimensionsValid, layoutContext]);

  const handleRotateSelected = useCallback(() => {
    if (!selectedId) return;
    setPlacedItems((prev) =>
      prev.map((it) => {
        if (it.instanceId !== selectedId) return it;
        if (Math.abs(it.widthM - it.depthM) < 0.4) return it;
        const nextW = it.depthM;
        const nextD = it.widthM;
        if (nextW > terrainWidthM || nextD > terrainDepthM) return it;
        const centerYNorm = it.yNorm - it.depthM / 2 / terrainDepthM;
        const nextX = Math.max(nextW / 2 / terrainWidthM, Math.min(1 - nextW / 2 / terrainWidthM, it.xNorm));
        const nextY = Math.max(nextD / terrainDepthM, Math.min(1, centerYNorm + nextD / 2 / terrainDepthM));
        return {
          ...it,
          widthM: nextW,
          depthM: nextD,
          xNorm: nextX,
          yNorm: nextY,
          rotationDeg: it.rotationDeg === 90 ? 0 : 90,
        };
      })
    );
  }, [selectedId, terrainWidthM, terrainDepthM]);

  const canRotateSelected = Boolean(
    selectedId &&
      placedItems.some(
        (it) =>
          it.instanceId === selectedId &&
          Math.abs(it.widthM - it.depthM) >= 0.4 &&
          it.depthM <= terrainWidthM &&
          it.widthM <= terrainDepthM
      )
  );

  const prevCtxRef = useRef(layoutContext);
  useEffect(() => {
    if (prevCtxRef.current === layoutContext) return;
    prevCtxRef.current = layoutContext;
    if (step === 3 && dimensionsValid) {
      computeLayout();
    }
  }, [layoutContext, step, dimensionsValid, computeLayout]);

  const validatePhysicalFit = useCallback((): string | null => {
    if (!dimensionsValid) return null;
    const tw = terrainWidthM;
    const td = terrainDepthM;
    const areaM2 = tw * td;
    const sel = items.filter((it) => (quantities[it.offerId] || 0) > 0);
    const hasOutdoor = sel.some((it) => it.venue === "outdoor");
    const hasSelectedTent = sel.some((it) => it.category === "tent");
    const canvasSel = sel.filter((it) => {
      if (!it.placedOnCanvas) return false;
      if (hasOutdoor && it.venue === "indoor") return false;
      return true;
    });

    for (const it of canvasSel) {
      const w = it.footprintM.widthM;
      const d = it.footprintM.depthM;
      const fitsNormal = w <= tw && d <= td;
      const fitsRotated = d <= tw && w <= td;
      if (!fitsNormal && !fitsRotated) {
        const name = itemLabels[it.labelKey] || it.offerId;
        return t("configurator.validation.itemLargerThanTerrain", { name, itemW: w, itemD: d, tw, td });
      }
    }

    let groundAreaM2 = 0;
    for (const it of canvasSel) {
      if (hasSelectedTent && it.insideTentPreferred) {
        if (it.renderKind === "table" && interiorStats.overflowTables > 0) {
          groundAreaM2 += it.footprintM.widthM * it.footprintM.depthM * interiorStats.overflowTables;
        }
        continue;
      }
      const qty = quantities[it.offerId] || 0;
      groundAreaM2 += it.footprintM.widthM * it.footprintM.depthM * qty;
    }

    if (groundAreaM2 > areaM2) {
      return t("configurator.validation.areaExceeded", { used: groundAreaM2.toFixed(1), area: areaM2.toFixed(1) });
    }
    return null;
  }, [dimensionsValid, terrainWidthM, terrainDepthM, items, quantities, interiorStats.overflowTables, itemLabels, t]);

  useEffect(() => {
    setFitError(null);
  }, [terrainWidthRaw, terrainDepthRaw, quantities]);

  useEffect(() => {
    if (prevStepRef.current === step) return;
    prevStepRef.current = step;
    requestAnimationFrame(() => {
      const target =
        step === 3 ? (step3PlanRef.current ?? stepsBarRef.current) : stepsBarRef.current;
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [step]);

  const goToResult = () => {
    if (!dimensionsValid) return;
    const err = validatePhysicalFit();
    if (err) {
      setFitError(err);
      if (step !== 2) setStep(2);
      requestAnimationFrame(() => {
        fitErrorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }
    setFitError(null);
    computeLayout();
    setStep(3);
  };

  // Rysowanie planu sytuacyjnego 2D w skali 1:1
  const floorPlanTexts = useMemo(
    () => ({
      locale: t("meta.locale"),
      tentInterior: (tables: number, chairs: number) =>
        t("floorPlan.tentInterior", { tables, chairs }),
      blower: t("floorPlan.blower"),
      overflowBanner: (count: number) =>
        t("floorPlan.overflowBanner", { count }),
      entrance: t("floorPlan.entrance"),
      power: t("floorPlan.power"),
      legendTent: t("floorPlan.legendTent"),
      legendFurniture: t("floorPlan.legendFurniture"),
      legendInflatable: t("floorPlan.legendInflatable"),
      legendFood: t("floorPlan.legendFood"),
      legendOverflow: t("floorPlan.legendOverflow"),
      engineRules: t("floorPlan.engineRules"),
      pngTitle: t("floorPlan.pngTitle"),
      pngRefPhoto: t("floorPlan.pngRefPhoto"),
      pngEstimateTitle: t("floorPlan.pngEstimateTitle"),
    }),
    [language, t]
  );

  useEffect(() => {
    if (step !== 3 || !canvasRef.current || !floorPlanMod) return;
    renderedBoxesRef.current = floorPlanMod.renderFloorPlanScene({
      canvas: canvasRef.current,
      items: placedItems,
      labels: itemLabels,
      terrain: { widthM: terrainWidthM, depthM: terrainDepthM },
      interior: interiorStats,
      sceneType,
      selectedId,
      showLabels,
      isDark,
      texts: floorPlanTexts,
      advisorMode,
      layoutContext,
    });
  }, [
    step,
    placedItems,
    itemLabels,
    terrainWidthM,
    terrainDepthM,
    interiorStats,
    sceneType,
    selectedId,
    showLabels,
    isDark,
    floorPlanTexts,
    advisorMode,
    layoutContext,
    floorPlanMod,
  ]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      cw: canvas.width,
      ch: canvas.height,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt || !floorPlanMod) return;
    const hit = floorPlanMod.hitTestFloorPlanBox(renderedBoxesRef.current, pt.x, pt.y);
    setSelectedId(hit);
    if (!hit) return;
    const item = placedItems.find((i) => i.instanceId === hit);
    if (!item) return;
    const m = floorPlanMod.getPlanMetrics(pt.cw, pt.ch, { widthM: terrainWidthM, depthM: terrainDepthM });
    const ptrXNorm = (pt.x - m.ox) / Math.max(1, m.pw);
    const ptrYNorm = (pt.y - m.oy) / Math.max(1, m.ph);
    ++layoutRunIdRef.current; // drag
    dragStateRef.current = {
      instanceId: hit,
      offsetXNorm: item.xNorm - ptrXNorm,
      offsetYNorm: item.yNorm - ptrYNorm,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const pt = getCanvasPoint(e);
    if (!pt || !floorPlanMod) return;
    const m = floorPlanMod.getPlanMetrics(pt.cw, pt.ch, { widthM: terrainWidthM, depthM: terrainDepthM });
    const tw = Math.max(4, terrainWidthM);
    const td = Math.max(4, terrainDepthM);
    const rawX = (pt.x - m.ox) / Math.max(1, m.pw) + drag.offsetXNorm;
    const rawY = (pt.y - m.oy) / Math.max(1, m.ph) + drag.offsetYNorm;
    setPlacedItems((prev) =>
      prev.map((it) => {
        if (it.instanceId !== drag.instanceId) return it;
        const xNorm =
          it.widthM >= tw
            ? 0.5
            : Math.max(it.widthM / (2 * tw), Math.min(1 - it.widthM / (2 * tw), rawX));
        const yNorm =
          it.depthM >= td ? 1.0 : Math.max(it.depthM / td, Math.min(1, rawY));
        return { ...it, xNorm, yNorm };
      })
    );
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current || !floorPlanMod) return;
    const link = document.createElement("a");
    link.download = "slodkolandia-plan-2d.png";
    link.href = floorPlanMod.exportCompositePlanPng({
      planCanvas: canvasRef.current,
      terrain: { widthM: terrainWidthM, depthM: terrainDepthM },
      photoImg: photo ? photo.img : null,
      quote: {
        lines: quote.lines.map((l) => {
          const cfg = items.find((i) => i.offerId === l.offerId);
          return {
            label: cfg ? itemLabels[cfg.labelKey] : l.offerId,
            quantity: l.quantity,
            subtotalText: `${l.isFromPrice ? t("configurator.priceFromPrefix") : ""}${l.subtotal} PLN`,
          };
        }),
        totalText: `${quote.hasFromPrices ? t("configurator.priceFromPrefix") : ""}${quote.totalPln} PLN`,
        warnings: layoutWarnings.map((w) => warningText(w)),
        advisorMode,
      },
      texts: floorPlanTexts,
    });
    link.click();
  };

  const handleSendToContact = () => {
    const lines = quote.lines.map((l) => {
      const cfg = items.find((i) => i.offerId === l.offerId);
      const label = cfg ? itemLabels[cfg.labelKey] : l.offerId;
      return `- ${label} x ${l.quantity} (${l.isFromPrice ? t("configurator.priceFromPrefix") : ""}${l.subtotal} PLN)`;
    });
    const addons: string[] = [];
    if (hasTent && freeGrass) addons.push(t("configurator.draft.addonGrass"));
    if (hasTent && freeLighting) addons.push(t("configurator.draft.addonLighting"));
    const notes = layoutWarnings.map((w) => warningText(w));
    const draft = [
      t("configurator.draft.title"),
      ...lines,
      ...(addons.length > 0 ? [`${t("configurator.draft.addonsLabel")}: ${addons.join(", ")}`] : []),
      `${t("configurator.draft.terrainLabel")}: ${terrainWidthM} × ${terrainDepthM} m (${terrainAreaM2.toLocaleString(t("meta.locale"), { maximumFractionDigits: 1 })} m²)`,
      ...(cityInput.trim() ? [`${t("configurator.draft.locationLabel")}: ${cityInput.trim()}`] : []),
      ...(notes.length > 0 ? [`${t("configurator.draft.notesLabel")}: ${notes.join("; ")}`] : []),
      `${t("configurator.draft.totalLabel")}: ${quote.hasFromPrices ? t("configurator.priceFromPrefix") : ""}${quote.totalPln} PLN`,
    ].join("\n");
    const attrMap: Record<string, string> = {
      "namioty-imprezowe": "namioty",
      "namioty-imprezowe-opt-2": "namioty",
      "stoly-krzesla-obrusy-item-0": "stoly",
      "stoly-krzesla-obrusy-item-1": "krzesla",
      "stoly-krzesla-obrusy-item-2": "obrusy",
      "stoly-krzesla-obrusy-item-5": "ogrzewanie",
      "dmuchane-atrakcje": "dmuchance",
      "wata-cukrowa": "wata",
      "popcorn": "popcorn",
      "fontanna-czekoladowa": "fontanna",
    };
    const checkedIds = Array.from(
      new Set(
        quote.lines
          .map((l) => attrMap[l.offerId])
          .filter((v): v is string => Boolean(v))
      )
    );
    try {
      sessionStorage.setItem(CONFIG_DRAFT_STORAGE_KEY, draft);
      sessionStorage.setItem("slodkolandia_config_attractions", JSON.stringify(checkedIds));
    } catch {
      // ignore storage errors
    }
    navigate(getInternalRoutePath(PAGE_KEYS.CONTACT, language));
  };

  const warningText = (w: LayoutWarning) => {
    switch (w.code) {
      case "TERRAIN_TOO_SMALL":
        return t("configurator.warning.terrainTooSmall");
      case "TABLES_EXCEED_TENT":
        return t("configurator.warning.tablesExceedTent", { detail: w.detail });
      case "CHAIRS_EXCEED_TENT":
        return t("configurator.warning.chairsExceedTent", { detail: w.detail });
      case "TABLES_WITHOUT_TENT":
        return t("configurator.warning.tablesWithoutTent");
      case "INDOOR_ITEM_WITH_OUTDOOR":
        return t("configurator.warning.indoorWithOutdoor");
      case "OVERFLOW_ITEMS":
        return t("configurator.warning.overflowItems");
    }
  };

  return (
    <section className="pt-24 pb-16 md:pt-28 md:pb-20 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <Badge
            variant="secondary"
            className="mb-3 bg-sky-100 text-sky-900 dark:bg-emerald-950 dark:text-emerald-200"
          >
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
            {t("configurator.header.badge")}
          </Badge>
          <h1 className="text-3xl md:text-5xl font-bold text-slate-900 dark:text-slate-100 mb-3">
            {t("configurator.header.title")}
          </h1>
          <p className="text-base md:text-lg text-slate-600 dark:text-slate-300">
            {t("configurator.header.subtitle")}
          </p>
        </div>

        {/* Pasek kroków */}
        <ol ref={stepsBarRef} className="grid grid-cols-3 gap-3 max-w-3xl mx-auto mb-10 scroll-mt-20" aria-label={t("configurator.steps.ariaLabel")}>
          {[
            { num: 1 as WizardStep, label: t("configurator.steps.s1") },
            { num: 2 as WizardStep, label: t("configurator.steps.s2") },
            { num: 3 as WizardStep, label: t("configurator.steps.s3") },
          ].map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            const disabled = (s.num === 2 && selections.length === 0) || (s.num === 3 && (!dimensionsValid || selections.length === 0));
            return (
              <li key={s.num}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => (s.num === 3 ? goToResult() : setStep(s.num))}
                  className={`w-full rounded-xl border px-3 py-3 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground border-primary"
                      : done
                        ? "bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
                        : "bg-white text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700 disabled:opacity-50"
                  }`}
                >
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>

        {/* KROK 1: WYBÓR SPRZĘTU */}
        {step === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {items.map((item) => {
                const qty = quantities[item.offerId] || 0;
                const priceLabel = `${item.offer.isFromPrice ? t("configurator.priceFromPrefix") : ""}${item.offer.unitPrice} PLN / ${unitText(item.offer.unitCode)}`;
                return (
                  <Card
                    key={item.offerId}
                    className={`border transition-colors dark:bg-slate-900 ${
                      qty > 0
                        ? "border-primary dark:border-emerald-500"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <CardContent className="p-4 flex gap-4 items-center">
                      <img
                        src={item.thumbnailSrc}
                        alt={itemLabels[item.labelKey]}
                        width={96}
                        height={96}
                        loading="lazy"
                        decoding="async"
                        className="w-20 h-20 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                      <div className="flex-1 min-w-0">
                        <h2 className="font-bold text-slate-900 dark:text-slate-100 text-sm leading-snug">
                          {itemLabels[item.labelKey]}
                        </h2>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="text-xs font-semibold text-sky-800 dark:text-emerald-400">
                            {priceLabel}
                          </span>
                          {item.venue === "indoor" && (<Badge variant="outline" className="text-[11px] px-1.5 py-0 border-amber-500 text-amber-800 dark:text-amber-300">{t("configurator.step1.indoorOnly")}</Badge>)}{item.includesTable && (<Badge variant="outline" className="text-[11px] px-1.5 py-0 border-emerald-500 text-emerald-800 dark:text-emerald-300">{t("configurator.step1.tableIncluded")}</Badge>)}{item.footprintM.widthM > 0 && (
                            <Badge variant="outline" className="text-[11px] px-1.5 py-0 dark:border-slate-600 dark:text-slate-300">
                              {item.footprintM.widthM}×{item.footprintM.depthM} m
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-3">
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="h-8 w-8"
                            disabled={qty <= 0}
                            aria-label={`${t("configurator.step1.removeAria")}: ${itemLabels[item.labelKey]}`}
                            onClick={() => updateQty(item.offerId, -1)}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <Input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            role="spinbutton"
                            aria-valuemin={0}
                            aria-valuemax={MAX_ITEM_QTY}
                            aria-valuenow={qty}
                            aria-label={`${t("configurator.step1.qtyAria")}: ${itemLabels[item.labelKey]}`}
                            value={qtyDrafts[item.offerId] ?? String(qty)}
                            onFocus={(e) => e.currentTarget.select()}
                            onChange={(e) => setExactQty(item.offerId, e.target.value)}
                            onBlur={() => clearQtyDraft(item.offerId)}
                            className="h-8 w-[4.5rem] px-1.5 text-center font-bold text-slate-900 dark:text-slate-100 tabular-nums"
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="h-8 w-8"
                            disabled={qty >= MAX_ITEM_QTY}
                            aria-label={`${t("configurator.step1.addAria")}: ${itemLabels[item.labelKey]}`}
                            onClick={() => updateQty(item.offerId, 1)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card className="lg:sticky lg:top-24 border-slate-200 dark:border-slate-800 dark:bg-slate-900">
              <CardHeader>
                <CardTitle className="text-xl text-slate-900 dark:text-slate-100">
                  {t("configurator.step1.summaryTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {quote.lines.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {t("configurator.step1.emptySummary")}
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {quote.lines.map((l) => {
                      const cfg = items.find((i) => i.offerId === l.offerId);
                      return (
                        <li
                          key={l.offerId}
                          className="flex justify-between gap-2 text-slate-700 dark:text-slate-200"
                        >
                          <span className="truncate">
                            {cfg ? itemLabels[cfg.labelKey] : l.offerId} × {l.quantity} {cfg ? unitText(cfg.offer.unitCode) : ""}
                          </span>
                          <span className="font-semibold shrink-0 tabular-nums">
                            {l.isFromPrice ? t("configurator.priceFromPrefix") : ""}{l.subtotal} PLN
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {hasTent && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      {t("configurator.step1.freeWithTent")}
                    </p>
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0">
                      <Checkbox
                        checked={freeGrass}
                        onCheckedChange={(v) => setFreeGrass(Boolean(v))}
                      />
                      {t("configurator.step1.addonGrass")}
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0">
                      <Checkbox
                        checked={freeLighting}
                        onCheckedChange={(v) => setFreeLighting(Boolean(v))}
                      />
                      {t("configurator.step1.addonLighting")}
                    </label>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                  <label htmlFor="cfg-city" className="text-sm font-medium leading-none flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                    <MapPin className="h-3.5 w-3.5" />
                    {t("configurator.step1.cityLabel")}
                  </label>
                  <Input
                    id="cfg-city"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder={t("configurator.step1.cityPlaceholder")}
                  />
                  {cityInput.trim() && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {areaPreview.freeTransport
                        ? t("configurator.step1.cityFreeZone")
                        : areaPreview.withinStandardRadius
                          ? t("configurator.step1.cityWithinRadius", { km: areaPreview.estimatedDistanceKm })
                          : areaPreview.status === "extended_quote"
                            ? t("configurator.step1.cityOutsideRadius", { km: areaPreview.estimatedDistanceKm })
                            : t("configurator.step1.cityUnknown")}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-baseline justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {t("configurator.step1.estimatedTotal")}
                  </span>
                  <span className="text-2xl font-bold text-sky-800 dark:text-emerald-400 tabular-nums">
                    {quote.hasFromPrices ? t("configurator.priceFromPrefix") : ""}
                    {quote.totalPln} PLN
                  </span>
                </div>

                <Button
                  type="button"
                  size="lg"
                  disabled={selections.length === 0}
                  onClick={() => setStep(2)}
                  className="w-full btn-gradient text-white font-semibold"
                >
                  {t("configurator.step1.next")}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* KROK 2: BRAMKA — POZIOME ZDJĘCIE + WYMIARY W METRACH */}
        {step === 2 && (
          <Card className="max-w-3xl mx-auto border-slate-200 dark:border-slate-800 dark:bg-slate-900">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <Camera className="h-6 w-6 text-primary" />
                {t("configurator.step2.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  handleTerrainFile(e.dataTransfer.files?.[0]);
                }}
                className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                  isDraggingFile
                    ? "border-primary bg-sky-50 dark:bg-emerald-950/40"
                    : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleTerrainFile(e.target.files?.[0])}
                />

                {photo ? (
                  <div className="space-y-3">
                    <img
                      src={photo.url}
                      alt={t("configurator.step2.previewAlt")}
                      className="max-h-72 w-auto mx-auto rounded-lg shadow border border-slate-200 dark:border-slate-700"
                    />
                    <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-emerald-800 dark:text-emerald-300 font-medium">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {photo.widthPx}×{photo.heightPx} px (
                        {(photo.widthPx / photo.heightPx).toFixed(2)}:1)
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {t("configurator.step2.replacePhoto")}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3 py-4">
                    <ImagePlus className="h-10 w-10 mx-auto text-slate-500 dark:text-slate-400" />
                    <p className="font-semibold text-slate-800 dark:text-slate-100">
                      {isIndoorOnly ? t("configurator.step2.dropHintIndoor") : t("configurator.step2.dropHint")}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {t("configurator.step2.photoRules", { minRatio: TERRAIN_RULES.minAspectRatio, minWidth: TERRAIN_RULES.minWidthPx })}
                    </p>
                    <Button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {t("configurator.step2.choosePhoto")}
                    </Button>
                  </div>
                )}
              </div>

              {photoError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/60 p-3 text-sm text-red-900 dark:text-red-200"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{photoError}</span>
                </div>
              )}
              {photo && photoSceneLoading && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t("configurator.step2.sceneLoading")}
                </p>
              )}
              {photo && !photoSceneLoading && photoScene && (() => {
                const hasFountain = (quantities["fontanna-czekoladowa"] || 0) > 0;
                const hasLargeOutdoor =
                  (quantities["dmuchane-atrakcje"] || 0) > 0 ||
                  (quantities["namioty-imprezowe"] || 0) > 0 ||
                  (quantities["namioty-imprezowe-opt-2"] || 0) > 0;
                const warnOutdoorFountain = photoScene.label === "outdoor" && hasFountain;
                const warnIndoorLarge = photoScene.label === "indoor" && hasLargeOutdoor;
                const isWarn = warnOutdoorFountain || warnIndoorLarge;
                const boxCls = isWarn
                  ? "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200"
                  : "border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200";
                return (
                  <div className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${boxCls}`}>
                    {isWarn ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    )}
                    <span>
                      {warnOutdoorFountain
                        ? t("configurator.step2.sceneWarnOutdoorFountain", { pct: photoScene.outdoorPct })
                        : warnIndoorLarge
                          ? t("configurator.step2.sceneWarnIndoorLarge", { pct: photoScene.indoorPct })
                          : photoScene.label === "outdoor"
                            ? t("configurator.step2.sceneOutdoor", { pct: photoScene.outdoorPct })
                            : photoScene.label === "indoor"
                              ? t("configurator.step2.sceneIndoor", { pct: photoScene.indoorPct })
                              : t("configurator.step2.sceneUncertain")}
                    </span>
                  </div>
                );
              })()}
              {photo && !photoSceneLoading && !photoScene && photoSceneFailed && (
                <div
                  role="status"
                  className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 p-3 text-xs text-slate-700 dark:text-slate-300"
                >
                  {t("configurator.step2.sceneUnavailable")}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="terrain-width" className="text-sm font-medium leading-none text-slate-800 dark:text-slate-100">
                    {t("configurator.step2.widthLabel")}
                  </label>
                  <Input
                    id="terrain-width"
                    type="number"
                    min={TERRAIN_RULES.minTerrainWidthM}
                    max={TERRAIN_RULES.maxTerrainWidthM}
                    step="0.5"
                    required
                    value={terrainWidthRaw}
                    onChange={(e) => setTerrainWidthRaw(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="terrain-depth" className="text-sm font-medium leading-none text-slate-800 dark:text-slate-100">
                    {t("configurator.step2.depthLabel")}
                  </label>
                  <Input
                    id="terrain-depth"
                    type="number"
                    min={TERRAIN_RULES.minTerrainDepthM}
                    max={TERRAIN_RULES.maxTerrainDepthM}
                    step="0.5"
                    required
                    value={terrainDepthRaw}
                    onChange={(e) => setTerrainDepthRaw(e.target.value)}
                  />
                </div>
              </div>

              {!dimensionsValid && (
                <p className="text-sm text-red-700 dark:text-red-300">
                  {t("configurator.step2.invalidDims", { min: TERRAIN_RULES.minTerrainWidthM, max: TERRAIN_RULES.maxTerrainWidthM })}
                </p>
              )}
              {fitError && (
                <div
                  ref={fitErrorRef}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/70 p-3.5 text-sm font-medium text-red-900 dark:text-red-200 scroll-mt-20"
                >
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                  <span>{fitError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-between gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  {t("configurator.step2.back")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={!dimensionsValid}
                  onClick={goToResult}
                  className="btn-gradient text-white font-semibold"
                >
                  {t("configurator.step2.generate")}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* KROK 3: WYNIK — PANORAMA + GOTOWE ZAMÓWIENIE */}
        {step === 3 && (
          <div className="space-y-6">
            <Card ref={step3PlanRef} className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 scroll-mt-20">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-2xl text-slate-900 dark:text-slate-100">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span>{t("configurator.step3.title")}</span>
                      <Badge
                        variant="outline"
                        className={
                          advisorMode === "onnx"
                            ? "border-emerald-500 text-emerald-800 dark:text-emerald-300 text-xs font-semibold"
                            : "border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                        }
                      >
                        {advisorMode === "onnx"
                          ? "AI ONNX v2"
                          : fallbackReason === "too_many_items" ? t("configurator.step3.rulesLimitBadge") : t("configurator.step3.rulesBadge")}
                      </Badge>
                      {advisorMode === "onnx" && layoutScore !== null && (
                        <Badge
                          variant="outline"
                          className={
                            (fitProb ?? 100) >= 60
                              ? "border-sky-500 text-sky-800 dark:text-sky-300 text-xs font-semibold"
                              : "border-amber-500 text-amber-800 dark:text-amber-300 text-xs font-semibold"
                          }
                        >
                          {(() => { const tight = (fitProb ?? 100) < 60 || layoutWarnings.some((w) => w.code === "TERRAIN_TOO_SMALL" || w.code === "OVERFLOW_ITEMS"); const pct = tight && fitProb !== null ? Math.min(layoutScore, fitProb) : layoutScore; return t(tight ? "configurator.step3.tightFit" : "configurator.step3.layoutScore", { pct }); })()}
                        </Badge>
                      )}
                    </span>
                  </CardTitle>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5">
                    <Move className="h-4 w-4" />
                    {t("configurator.step3.dragHint")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0">
                    <Checkbox
                      checked={showLabels}
                      onCheckedChange={(v) => setShowLabels(Boolean(v))}
                    />
                    {t("configurator.step3.labels")}
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canRotateSelected}
                    onClick={handleRotateSelected}
                    title={
                      canRotateSelected
                        ? t("configurator.step3.rotateTitleEnabled") : t("configurator.step3.rotateTitleDisabled")
                    }
                  >
                    <RotateCw className="h-4 w-4 mr-1.5" />
                    {t("configurator.step3.rotate90")}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={computeLayout}>
                    <RefreshCw className="h-4 w-4 mr-1.5" />
                    {t("configurator.step3.autoArrange")}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={handleDownloadPng}>
                    <Download className="h-4 w-4 mr-1.5" />
                    {t("configurator.step3.downloadPng")}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 px-3 py-2.5 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {t("configurator.step3.styleLabel")}
                    </span>
                    {(
                      [
                        ["family", t("configurator.step3.styleFamily")],
                        ["compact", t("configurator.step3.styleCompact")],
                        ["throughput", t("configurator.step3.styleThroughput")],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setLayoutContext((p) => ({ ...p, style: val as LayoutStyle }))}
                        className={
                          layoutContext.style === val
                            ? "px-2 py-1 rounded bg-sky-600 text-white font-semibold"
                            : "px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {t("configurator.step3.entranceLabel")}
                    </span>
                    {(
                      [
                        ["bottom", t("configurator.step3.sideBottom")],
                        ["top", t("configurator.step3.sideTop")],
                        ["left", t("configurator.step3.sideLeft")],
                        ["right", t("configurator.step3.sideRight")],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setLayoutContext((p) => ({ ...p, entrance: val as EntranceSide }))}
                        className={
                          layoutContext.entrance === val
                            ? "px-2 py-1 rounded bg-emerald-600 text-white font-semibold"
                            : "px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {t("configurator.step3.powerLabel")}
                    </span>
                    {(
                      [
                        ["left", t("configurator.step3.sideLeft")],
                        ["right", t("configurator.step3.sideRight")],
                        ["top", t("configurator.step3.sideTop")],
                        ["bottom", t("configurator.step3.sideBottom")],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setLayoutContext((p) => ({ ...p, powerCorner: val as PowerCorner }))}
                        className={
                          layoutContext.powerCorner === val
                            ? "px-2 py-1 rounded bg-amber-600 text-white font-semibold"
                            : "px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                  <canvas
                    ref={canvasRef}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    className="w-full h-auto block cursor-grab active:cursor-grabbing touch-none"
                    aria-label={t("configurator.step3.canvasAria")}
                  />
                </div>

                {placedItems.length === 0 && (
                  <div
                    role="status"
                    className="rounded-lg border border-sky-200 bg-sky-50 dark:border-sky-800 dark:bg-sky-950/60 p-3 text-sm text-sky-950 dark:text-sky-100"
                  >
                    {t("configurator.step3.emptyCanvasNotice")}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 text-sm text-slate-700 dark:text-slate-300">
                  <span>
                    {t("configurator.step3.terrainArea")}{" "}
                    <strong className="text-slate-900 dark:text-slate-100">{terrainAreaM2.toLocaleString(t("meta.locale"), { maximumFractionDigits: 1 })} m²</strong>
                  </span>
                  <span>
                    {t("configurator.step3.usedArea")}{" "}
                    <strong className="text-slate-900 dark:text-slate-100">{usedAreaM2.toLocaleString(t("meta.locale"), { maximumFractionDigits: 1 })} m²</strong>
                  </span>
                </div>

                {photo && (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-3">
                    <img src={photo.url} alt={t("configurator.step3.refPhotoAlt")} className="h-24 w-auto rounded-md border border-slate-200 dark:border-slate-700 object-cover" />
                    <div className="text-sm text-slate-700 dark:text-slate-300">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{t("configurator.step3.refPhotoTitle")}</p>
                      <p className="text-xs mt-1">{t("configurator.step3.refPhotoDesc")}</p>
                    </div>
                  </div>
                )}
                {layoutWarnings.length > 0 && (
                  <div className="space-y-2">
                    {layoutWarnings.map((w, idx) => (
                      <div
                        key={`${w.code}-${idx}`}
                        className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/60 p-3 text-sm text-amber-950 dark:text-amber-200"
                      >
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{warningText(w)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
              <CardHeader>
                <CardTitle className="text-xl text-slate-900 dark:text-slate-100">
                  {t("configurator.step3.summaryTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        <th className="py-2 pr-4">{t("configurator.step3.colItem")}</th>
                        <th className="py-2 pr-4">{t("configurator.step3.colQty")}</th>
                        <th className="py-2 pr-4">{t("configurator.step3.colUnitPrice")}</th>
                        <th className="py-2 text-right">{t("configurator.step3.colSubtotal")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quote.lines.map((l) => {
                        const cfg = items.find((i) => i.offerId === l.offerId);
                        return (
                          <tr
                            key={l.offerId}
                            className="border-b border-slate-100 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                          >
                            <td className="py-2.5 pr-4 font-medium">
                              {cfg ? itemLabels[cfg.labelKey] : l.offerId}
                            </td>
                            <td className="py-2.5 pr-4 tabular-nums">{l.quantity}</td>
                            <td className="py-2.5 pr-4 tabular-nums">
                              {l.isFromPrice ? t("configurator.priceFromPrefix") : ""}
                              {l.unitPrice} PLN
                            </td>
                            <td className="py-2.5 text-right font-semibold tabular-nums">
                              {l.isFromPrice ? t("configurator.priceFromPrefix") : ""}{l.subtotal} PLN
                            </td>
                          </tr>
                        );
                      })}
                      {hasTent && freeGrass && (
                        <tr className="border-b border-slate-100 dark:border-slate-800 text-emerald-800 dark:text-emerald-300">
                          <td className="py-2.5 pr-4 font-medium">
                            {t("configurator.draft.addonGrass")}
                          </td>
                          <td className="py-2.5 pr-4 tabular-nums">—</td>
                          <td className="py-2.5 pr-4 tabular-nums">0 PLN</td>
                          <td className="py-2.5 text-right font-semibold tabular-nums">0 PLN</td>
                        </tr>
                      )}
                      {hasTent && freeLighting && (
                        <tr className="border-b border-slate-100 dark:border-slate-800 text-emerald-800 dark:text-emerald-300">
                          <td className="py-2.5 pr-4 font-medium">
                            {t("configurator.draft.addonLighting")}
                          </td>
                          <td className="py-2.5 pr-4 tabular-nums">—</td>
                          <td className="py-2.5 pr-4 tabular-nums">0 PLN</td>
                          <td className="py-2.5 text-right font-semibold tabular-nums">0 PLN</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pt-2">
                  <div className="max-w-xl">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {t("configurator.step3.estimateDisclaimer")}
                    </p>
                    <p className="text-2xl font-bold text-sky-800 dark:text-emerald-400 mt-1 tabular-nums">
                      {quote.hasFromPrices ? t("configurator.priceFromPrefix") : ""}
                      {quote.totalPln} PLN
                    </p>
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap shrink-0 gap-3">
                    <Button type="button" variant="outline" onClick={() => setStep(2)}>
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      {t("configurator.step3.editTerrain")}
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      onClick={handleSendToContact}
                      className="btn-gradient text-white font-semibold"
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {t("configurator.step3.toInquiry")}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </section>
  );
}
