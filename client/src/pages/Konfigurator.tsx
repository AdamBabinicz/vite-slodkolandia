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

export default function Konfigurator() {
  const { language, t } = useLanguage();
  const isEn = language === "en";
  const unitText = (code: string) => code === "HUR" ? (isEn ? "hr" : "godz.") : code === "C62" ? (isEn ? "pcs" : "szt.") : (isEn ? "event" : "imp."); 
  const [, navigate] = useLocation();

  const items = useMemo(() => getResolvedConfiguratorItems(), []);

  const [step, setStep] = useState<WizardStep>(1);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const item of items) init[item.offerId] = item.defaultQty;
    return init;
  });
  const [freeGrass, setFreeGrass] = useState(true);
  const [freeLighting, setFreeLighting] = useState(true);
  const [cityInput, setCityInput] = useState("");

  const [terrainWidthRaw, setTerrainWidthRaw] = useState("14");
  const [terrainDepthRaw, setTerrainDepthRaw] = useState("10");
  const [photo, setPhoto] = useState<TerrainPhoto | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoScene, setPhotoScene] = useState<{ label: "indoor" | "outdoor" | "uncertain"; indoorPct: number; outdoorPct: number } | null>(null);
  const [photoSceneLoading, setPhotoSceneLoading] = useState(false);
  const sceneRunIdRef = useRef(0);
  const [fitError, setFitError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [placedItems, setPlacedItems] = useState<PlacedItem[]>([]);
  const [layoutWarnings, setLayoutWarnings] = useState<LayoutWarning[]>([]);
  const [usedAreaM2, setUsedAreaM2] = useState(0);
  const [terrainAreaM2, setTerrainAreaM2] = useState(0);
  const [advisorMode, setAdvisorMode] = useState<"rules" | "onnx">("rules");
  const [sceneType, setSceneType] = useState<SceneType>("outdoor");
  const [layoutContext, setLayoutContext] = useState<LayoutContext>(DEFAULT_LAYOUT_CONTEXT);
  const [layoutScore, setLayoutScore] = useState<number | null>(null);
  const [fitProb, setFitProb] = useState<number | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const [floorPlanMod, setFloorPlanMod] = useState<FloorPlanMod | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);


  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutRunIdRef = useRef(0);
  const renderedBoxesRef = useRef<FloorPlanBox[]>([]);
  const dragStateRef = useRef<{
    instanceId: string;
    offsetXNorm: number;
    offsetYNorm: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const setExactQty = (offerId: string, maxQty: number, raw: string) => {
    const digitsOnly = raw.replace(/\D+/g, "");
    if (digitsOnly === "") {
      setQtyDrafts((prev) => ({ ...prev, [offerId]: "" }));
      setQuantities((prev) => ({ ...prev, [offerId]: 0 }));
      return;
    }
    const normalized = digitsOnly.replace(/^0+(?=\d)/, "");
    const parsed = Number.parseInt(normalized, 10);
    const next = Number.isFinite(parsed) ? Math.max(0, Math.min(maxQty, parsed)) : 0;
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
  const updateQty = (offerId: string, maxQty: number, delta: number) => {
    clearQtyDraft(offerId);
    setQuantities((prev) => {
      const next = Math.max(0, Math.min(maxQty, (prev[offerId] || 0) + delta));
      return { ...prev, [offerId]: next };
    });
  };

  const handleTerrainFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setPhotoError(
          t(
            "configurator.errors.notImage",
            undefined,
            isEn
              ? "Please choose an image file (JPG, PNG, WebP, AVIF)."
              : "Wybierz plik graficzny (JPG, PNG, WebP, AVIF)."
          )
        );
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        if (img.naturalWidth < TERRAIN_RULES.minWidthPx) {
          URL.revokeObjectURL(objectUrl);
          setPhotoError(
            isEn
              ? `Image is too narrow (${img.naturalWidth}px). Minimum width is ${TERRAIN_RULES.minWidthPx}px.`
              : `Zdjęcie ma za małą szerokość (${img.naturalWidth} px). Wymagane minimum to ${TERRAIN_RULES.minWidthPx} px.`
          );
          return;
        }
        if (ratio < TERRAIN_RULES.minAspectRatio) {
          URL.revokeObjectURL(objectUrl);
          setPhotoError(
            isEn
              ? `Photo must be horizontal/panoramic (width/height ≥ ${TERRAIN_RULES.minAspectRatio}). Yours is ${ratio.toFixed(2)}.`
              : `Zdjęcie musi być poziome / panoramiczne (proporcja szer./wys. ≥ ${TERRAIN_RULES.minAspectRatio}). Twoje ma ${ratio.toFixed(2)}.`
          );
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
          })
          .finally(() => {
            if (sceneRunIdRef.current !== sRunId) return;
            setPhotoSceneLoading(false);
          });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setPhotoError(
          isEn
            ? "Could not read this image file."
            : "Nie udało się odczytać pliku graficznego."
        );
      };
      img.src = objectUrl;
    },
    [isEn, t]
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

  // Czyszczenie objectURL przy odmontowaniu
  useEffect(() => {
    return () => {
      if (photo?.url) URL.revokeObjectURL(photo.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        (it) => it.instanceId === selectedId && Math.abs(it.widthM - it.depthM) >= 0.4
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
      if (it.footprintM.widthM > tw || it.footprintM.depthM > td) {
        const name = itemLabels[it.labelKey] || it.offerId;
        return isEn
          ? `${name} (${it.footprintM.widthM}×${it.footprintM.depthM} m) is physically larger than your terrain (${tw}×${td} m). Increase terrain dimensions or change equipment.`
          : `Wybrany sprzęt jest większy od podanego terenu: ${name} (${it.footprintM.widthM}×${it.footprintM.depthM} m) nie zmieści się na działce ${tw}×${td} m. Powiększ wymiary terenu lub zmień wybór sprzętu.`;
      }
    }

    let groundAreaM2 = 0;
    for (const it of canvasSel) {
      if (hasSelectedTent && it.insideTentPreferred) continue;
      const qty = quantities[it.offerId] || 0;
      groundAreaM2 += it.footprintM.widthM * it.footprintM.depthM * qty;
    }

    if (groundAreaM2 > areaM2) {
      return isEn
        ? `Selected equipment (${groundAreaM2.toFixed(1)} m²) exceeds your terrain area (${areaM2.toFixed(1)} m²). Increase terrain dimensions or remove some items.`
        : `Wybrany sprzęt (${groundAreaM2.toFixed(1)} m²) przekracza powierzchnię działki (${areaM2.toFixed(1)} m²). Powiększ wymiary terenu lub zmniejsz liczbę atrakcji.`;
    }
    return null;
  }, [dimensionsValid, terrainWidthM, terrainDepthM, items, quantities, itemLabels, isEn]);

  useEffect(() => {
    setFitError(null);
  }, [terrainWidthRaw, terrainDepthRaw, quantities]);

  const goToResult = () => {
    if (!dimensionsValid) return;
    const err = validatePhysicalFit();
    if (err) {
      setFitError(err);
      if (step !== 2) setStep(2);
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
    const item = placedItems.find((i) => i.instanceId === drag.instanceId);
    const halfW = item ? item.widthM / (2 * Math.max(4, terrainWidthM)) : 0.05;
    const depthN = item ? item.depthM / Math.max(4, terrainDepthM) : 0.08;
    const xNorm = Math.max(halfW, Math.min(1 - halfW, (pt.x - m.ox) / Math.max(1, m.pw) + drag.offsetXNorm));
    const yNorm = Math.max(depthN, Math.min(1, (pt.y - m.oy) / Math.max(1, m.ph) + drag.offsetYNorm));
    setPlacedItems((prev) =>
      prev.map((it) =>
        it.instanceId === drag.instanceId ? { ...it, xNorm, yNorm } : it
      )
    );
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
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
            subtotalText: `${l.isFromPrice ? (isEn ? "from " : "od ") : ""}${l.subtotal} PLN`,
          };
        }),
        totalText: `${quote.hasFromPrices ? (isEn ? "from " : "od ") : ""}${quote.totalPln} PLN`,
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
      return `- ${label} x ${l.quantity} (${l.isFromPrice ? "od " : ""}${l.subtotal} PLN)`;
    });
    const addons: string[] = [];
    if (hasTent && freeGrass) addons.push(isEn ? "Decorative grass (free)" : "Trawa dekoracyjna (gratis)");
    if (hasTent && freeLighting) addons.push(isEn ? "Night lighting (free)" : "Oświetlenie nocne (gratis)");
    const notes = layoutWarnings.map((w) => warningText(w));
    const draft = [
      isEn ? "Event configurator summary:" : "Podsumowanie z konfiguratora eventowego:",
      ...lines,
      ...(addons.length > 0 ? [`${isEn ? "Free add-ons" : "Gratisy"}: ${addons.join(", ")}`] : []),
      `${isEn ? "Terrain size" : "Wymiary terenu"}: ${terrainWidthM} × ${terrainDepthM} m (${terrainAreaM2} m²)`,
      ...(cityInput.trim() ? [`${isEn ? "Location" : "Miejscowość"}: ${cityInput.trim()}`] : []),
      ...(notes.length > 0 ? [`${isEn ? "Layout notes" : "Uwagi z planu"}: ${notes.join("; ")}`] : []),
      `${isEn ? "Estimated total" : "Szacunkowa wycena"}: ${quote.hasFromPrices ? (isEn ? "from " : "od ") : ""}${quote.totalPln} PLN`,
    ].join("\n");
    const attrMap: Record<string, string> = {
      "namioty-imprezowe": "namioty",
      "namioty-imprezowe-opt-2": "namioty",
      "stoly-krzesla-obrusy-item-0": "stoly",
      "stoly-krzesla-obrusy-item-1": "krzesla",
      "stoly-krzesla-obrusy-item-2": "obrusy",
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
        return isEn
          ? "Selected equipment exceeds the declared terrain area — consider a larger space or fewer items."
          : "Wybrany sprzęt przekracza deklarowaną powierzchnię terenu — rozważ większy teren lub mniejszą liczbę atrakcji.";
      case "TABLES_EXCEED_TENT":
        return isEn
          ? `Selected tents comfortably fit up to ${w.detail} tables.`
          : `Wybrane namioty mieszczą wygodnie do ${w.detail} stołów.`;
      case "CHAIRS_EXCEED_TENT":
        return isEn
          ? `Selected tents comfortably fit up to ${w.detail} chairs.`
          : `Wybrane namioty mieszczą wygodnie do ${w.detail} krzeseł.`;
      case "TABLES_WITHOUT_TENT":
        return isEn
          ? "You added tables without selecting a tent — they will be arranged outdoors."
          : "Wybrałeś stoły bez namiotu — zaplanuj je na otwartej przestrzeni.";
      case "INDOOR_ITEM_WITH_OUTDOOR": return isEn ? "Chocolate fountain (table included) can only be placed indoors (room/hall), not inside a tent or outdoors — it was excluded from the outdoor scene preview." : "Fontanna czekoladowa (ze stołem w zestawie) może stać wyłącznie w pomieszczeniu pod dachem (np. salon, sala) — nie w namiocie ani na zewnątrz, dlatego nie została umieszczona na podglądzie plenerowym."; case "OVERFLOW_ITEMS":
        return isEn
          ? "Some items were scaled closer together to fit the width of your frame."
          : "Część elementów została zbliżona, aby zmieściła się w szerokości kadru.";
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
            {isEn ? "Event Visualizer (Beta)" : "Konfigurator Eventowy"}
          </Badge>
          <h1 className="text-3xl md:text-5xl font-bold text-slate-900 dark:text-slate-100 mb-3">
            {isEn
              ? "Plan Your Event & Preview Your Space"
              : "Zaplanuj Imprezę na Swoim Terenie"}
          </h1>
          <p className="text-base md:text-lg text-slate-600 dark:text-slate-300">
            {isEn
              ? "Pick equipment, enter terrain dimensions (reference photo optional), and get a 1:1 scale 2D layout plan plus price estimate."
              : "Wybierz sprzęt, podaj wymiary terenu (zdjęcie orientacyjne — opcjonalne) i odbierz plan sytuacyjny 2D w skali 1:1 oraz gotową wycenę."}
          </p>
        </div>

        {/* Pasek kroków */}
        <ol className="grid grid-cols-3 gap-3 max-w-3xl mx-auto mb-10" aria-label={isEn ? "Configurator steps" : "Kroki konfiguratora"}>
          {[
            { num: 1 as WizardStep, label: isEn ? "1. Equipment" : "1. Sprzęt" },
            { num: 2 as WizardStep, label: isEn ? "2. Photo & Size" : "2. Teren i wymiary" },
            { num: 3 as WizardStep, label: isEn ? "3. Result" : "3. Wynik i wycena" },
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
                const priceLabel = `${item.offer.isFromPrice ? (isEn ? "from " : "od ") : ""}${item.offer.unitPrice} PLN / ${unitText(item.offer.unitCode)}`;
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
                          {item.venue === "indoor" && (<Badge variant="outline" className="text-[11px] px-1.5 py-0 border-amber-500 text-amber-800 dark:text-amber-300">{isEn ? "Indoor only" : "Tylko wnętrze"}</Badge>)}{item.includesTable && (<Badge variant="outline" className="text-[11px] px-1.5 py-0 border-emerald-500 text-emerald-800 dark:text-emerald-300">{isEn ? "Table included" : "Stół w zestawie"}</Badge>)}{item.footprintM.widthM > 0 && (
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
                            aria-label={`${isEn ? "Remove" : "Odejmij"}: ${itemLabels[item.labelKey]}`}
                            onClick={() => updateQty(item.offerId, item.maxQty, -1)}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <Input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            role="spinbutton"
                            aria-valuemin={0}
                            aria-valuemax={item.maxQty}
                            aria-valuenow={qty}
                            aria-label={`${isEn ? "Quantity" : "Ilość"}: ${itemLabels[item.labelKey]}`}
                            value={qtyDrafts[item.offerId] ?? String(qty)}
                            onFocus={(e) => e.currentTarget.select()}
                            onChange={(e) => setExactQty(item.offerId, item.maxQty, e.target.value)}
                            onBlur={() => clearQtyDraft(item.offerId)}
                            className="h-8 w-16 px-2 text-center font-bold text-slate-900 dark:text-slate-100 tabular-nums"
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="h-8 w-8"
                            disabled={qty >= item.maxQty}
                            aria-label={`${isEn ? "Add" : "Dodaj"}: ${itemLabels[item.labelKey]}`}
                            onClick={() => updateQty(item.offerId, item.maxQty, 1)}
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
                  {isEn ? "Order Summary" : "Podsumowanie wyboru"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {quote.lines.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {isEn
                      ? "Select at least one item to continue."
                      : "Wybierz co najmniej jedną pozycję, aby przejść dalej."}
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
                            {l.subtotal} PLN
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {hasTent && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      {isEn ? "Free with tent" : "Gratis do namiotu"}
                    </p>
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                      <Checkbox
                        checked={freeGrass}
                        onCheckedChange={(v) => setFreeGrass(Boolean(v))}
                      />
                      {isEn ? "Decorative grass (0 PLN)" : "Trawa dekoracyjna (0 PLN)"}
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                      <Checkbox
                        checked={freeLighting}
                        onCheckedChange={(v) => setFreeLighting(Boolean(v))}
                      />
                      {isEn ? "Night lighting garlands (0 PLN)" : "Oświetlenie nocne / girlandy (0 PLN)"}
                    </label>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                  <label htmlFor="cfg-city" className="text-sm font-medium leading-none flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                    <MapPin className="h-3.5 w-3.5" />
                    {isEn ? "Town / city (optional)" : "Miejscowość (opcjonalnie)"}
                  </label>
                  <Input
                    id="cfg-city"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder={isEn ? "e.g. Radom, Pionki, Warszawa" : "np. Radom, Pionki, Kozienice"}
                  />
                  {cityInput.trim() && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {areaPreview.freeTransport
                        ? isEn
                          ? "Free transport zone (≤15 km from Radom)."
                          : "Darmowy transport (strefa do 15 km od Radomia)."
                        : areaPreview.withinStandardRadius
                          ? isEn
                            ? `Within standard 100 km radius (~${areaPreview.estimatedDistanceKm} km).`
                            : `Standardowy zasięg do 100 km (ok. ${areaPreview.estimatedDistanceKm} km).`
                          : areaPreview.status === "extended_quote"
                            ? isEn
                              ? `Outside 100 km radius (~${areaPreview.estimatedDistanceKm} km) — individual quote.`
                              : `Poza promieniem 100 km (ok. ${areaPreview.estimatedDistanceKm} km) — wycena indywidualna.`
                            : isEn
                              ? "We'll confirm delivery cost based on your town."
                              : "Koszt dojazdu potwierdzimy indywidualnie."}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-baseline justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? "Estimated total" : "Razem szacunkowo"}
                  </span>
                  <span className="text-2xl font-bold text-sky-800 dark:text-emerald-400 tabular-nums">
                    {quote.hasFromPrices ? (isEn ? "from " : "od ") : ""}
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
                  {isEn ? "Next: Terrain Photo" : "Dalej: Zdjęcie terenu"}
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
                {isEn
                  ? "Upload Horizontal Terrain Photo & Dimensions"
                  : "Podaj wymiary terenu (zdjęcie orientacyjne — opcjonalne)"}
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
                      alt={isEn ? "Uploaded terrain preview" : "Podgląd wgranego terenu"}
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
                      {isEn ? "Replace photo" : "Zmień zdjęcie"}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3 py-4">
                    <ImagePlus className="h-10 w-10 mx-auto text-slate-500 dark:text-slate-400" />
                    <p className="font-semibold text-slate-800 dark:text-slate-100">
                      {isEn
                        ? "Drop a horizontal / panoramic photo here, click to pick, or press Ctrl+V"
                        : isIndoorOnly ? "Przeciągnij poziome zdjęcie salonu, pokoju lub sali (z miejscem na stół) albo wklej Ctrl+V" : "Przeciągnij poziome / panoramiczne zdjęcie terenu, wybierz plik albo wklej przez Ctrl+V"}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {isEn
                        ? `Required: horizontal layout (ratio ≥ ${TERRAIN_RULES.minAspectRatio}), min. ${TERRAIN_RULES.minWidthPx}px wide. Processed locally in your browser.`
                        : `Wymagane: układ poziomy (proporcja ≥ ${TERRAIN_RULES.minAspectRatio}), min. ${TERRAIN_RULES.minWidthPx} px szerokości. Zdjęcie zostaje wyłącznie w Twojej przeglądarce.`}
                    </p>
                    <Button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {isEn ? "Choose photo" : "Wybierz zdjęcie"}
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
                  {isEn
                    ? "AI is analyzing your photo locally in your browser..."
                    : "AI analizuje zdjęcie lokalnie w przeglądarce..."}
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
                        ? isEn
                          ? `AI detected an outdoor scene (${photoScene.outdoorPct}%). The chocolate fountain is for indoor use only.`
                          : `AI rozpoznało plener (${photoScene.outdoorPct}%). Fontanna czekoladowa przeznaczona jest wyłącznie do wnętrz.`
                        : warnIndoorLarge
                          ? isEn
                            ? `AI detected an indoor scene (${photoScene.indoorPct}%). Please verify ceiling height and access for tents/inflatables.`
                            : `AI rozpoznało wnętrze (${photoScene.indoorPct}%). Sprawdź wysokość sufitu i miejsce wjazdu dla namiotu / dmuchańca.`
                          : photoScene.label === "outdoor"
                            ? isEn
                              ? `AI detected: Outdoor (${photoScene.outdoorPct}%).`
                              : `AI rozpoznało: Plener (${photoScene.outdoorPct}%).`
                            : photoScene.label === "indoor"
                              ? isEn
                                ? `AI detected: Indoor (${photoScene.indoorPct}%).`
                                : `AI rozpoznało: Wnętrze (${photoScene.indoorPct}%).`
                              : isEn
                                ? "AI scene check: mixed / uncertain (continue normally)."
                                : "AI: typ otoczenia niepewny / mieszany (możesz kontynuować)."}
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="terrain-width" className="text-sm font-medium leading-none text-slate-800 dark:text-slate-100">
                    {isEn ? "Available width (meters) *" : "Dostępna szerokość terenu [m] *"}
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
                    {isEn ? "Available depth (meters) *" : "Dostępna głębokość terenu [m] *"}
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
                  {isEn
                    ? `Enter valid dimensions (${TERRAIN_RULES.minTerrainWidthM}–${TERRAIN_RULES.maxTerrainWidthM} m).`
                    : `Podaj poprawne wymiary terenu (${TERRAIN_RULES.minTerrainWidthM}–${TERRAIN_RULES.maxTerrainWidthM} m).`}
                </p>
              )}
              {fitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/70 p-3.5 text-sm font-medium text-red-900 dark:text-red-200"
                >
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                  <span>{fitError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-between gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  {isEn ? "Back" : "Wróć"}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={!dimensionsValid}
                  onClick={goToResult}
                  className="btn-gradient text-white font-semibold"
                >
                  {isEn ? "Generate Preview & Quote" : "Generuj wizualizację i wycenę"}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* KROK 3: WYNIK — PANORAMA + GOTOWE ZAMÓWIENIE */}
        {step === 3 && (
          <div className="space-y-6">
            <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-2xl text-slate-900 dark:text-slate-100">
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span>{isEn ? "Panoramic Event Preview" : "Plan sytuacyjny imprezy 2D (skala 1:1)"}</span>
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
                          : isEn
                            ? "Rules"
                            : "Reguły"}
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
                          {(() => { const tight = (fitProb ?? 100) < 60 || layoutWarnings.some((w) => w.code === "TERRAIN_TOO_SMALL" || w.code === "OVERFLOW_ITEMS"); const pct = tight && fitProb !== null ? Math.min(layoutScore, fitProb) : layoutScore; return isEn ? (tight ? `Tight fit: ${pct}%` : `Layout score: ${pct}%`) : (tight ? `Ciasno: ${pct}%` : `Jakość układu: ${pct}%`); })()}
                        </Badge>
                      )}
                    </span>
                  </CardTitle>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5">
                    <Move className="h-4 w-4" />
                    {isEn
                      ? "Drag any item directly on your lawn to adjust its spot."
                      : "Przeciągnij dowolny element po siatce 1×1 m, aby dopasować układ."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                    <Checkbox
                      checked={showLabels}
                      onCheckedChange={(v) => setShowLabels(Boolean(v))}
                    />
                    {isEn ? "Labels" : "Etykiety"}
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canRotateSelected}
                    onClick={handleRotateSelected}
                    title={
                      canRotateSelected
                        ? isEn
                          ? "Rotate selected item by 90°"
                          : "Obróć zaznaczony obiekt o 90°"
                        : isEn
                          ? "Click a rectangular item (e.g. 6×10 m tent, inflatable, table) to rotate"
                          : "Kliknij prostokątny obiekt (np. namiot 6×10 m, dmuchaniec, stół), aby go obrócić"
                    }
                  >
                    <RotateCw className="h-4 w-4 mr-1.5" />
                    {isEn ? "Rotate 90°" : "Obróć 90°"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={computeLayout}>
                    <RefreshCw className="h-4 w-4 mr-1.5" />
                    {isEn ? "Auto-arrange" : "Ułóż ponownie"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={handleDownloadPng}>
                    <Download className="h-4 w-4 mr-1.5" />
                    {isEn ? "Download PNG" : "Pobierz PNG"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 px-3 py-2.5 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {isEn ? "Style:" : "Styl:"}
                    </span>
                    {(
                      [
                        ["family", isEn ? "Family" : "Rodzinny"],
                        ["compact", isEn ? "Compact" : "Kompaktowy"],
                        ["throughput", isEn ? "High-flow" : "Przepustowy"],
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
                      {isEn ? "Entrance:" : "Wejście:"}
                    </span>
                    {(
                      [
                        ["bottom", isEn ? "Bottom" : "Dół"],
                        ["top", isEn ? "Top" : "Góra"],
                        ["left", isEn ? "Left" : "Lewo"],
                        ["right", isEn ? "Right" : "Prawo"],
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
                      {isEn ? "Power:" : "Prąd:"}
                    </span>
                    {(
                      [
                        ["left", isEn ? "Left" : "Lewo"],
                        ["right", isEn ? "Right" : "Prawo"],
                        ["top", isEn ? "Top" : "Góra"],
                        ["bottom", isEn ? "Bottom" : "Dół"],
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
                    aria-label={isEn ? "Interactive panoramic event layout" : "Interaktywny panoramiczny podgląd rozstawienia sprzętu"}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 text-sm text-slate-700 dark:text-slate-300">
                  <span>
                    {isEn ? "Terrain area:" : "Powierzchnia terenu:"}{" "}
                    <strong className="text-slate-900 dark:text-slate-100">{terrainAreaM2} m²</strong>
                  </span>
                  <span>
                    {isEn ? "Occupied (with safety margin):" : "Zajęte (z buforem bezpieczeństwa):"}{" "}
                    <strong className="text-slate-900 dark:text-slate-100">{usedAreaM2} m²</strong>
                  </span>
                </div>

                {photo && (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-3">
                    <img src={photo.url} alt={isEn ? "Reference terrain photo" : "Zdjęcie orientacyjne terenu"} className="h-24 w-auto rounded-md border border-slate-200 dark:border-slate-700 object-cover" />
                    <div className="text-sm text-slate-700 dark:text-slate-300">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{isEn ? "Reference photo for the event team" : "Zdjęcie orientacyjne dla właściciela"}</p>
                      <p className="text-xs mt-1">{isEn ? "Included automatically when you click Download PNG so you can send the 2D plan and photo together." : "Dołącza się automatycznie w pliku po kliknięciu Pobierz PNG — możesz wysłać plan i zdjęcie jednym plikiem."}</p>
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
                  {isEn ? "Priced Order Summary" : "Wycenione zamówienie"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        <th className="py-2 pr-4">{isEn ? "Item" : "Pozycja"}</th>
                        <th className="py-2 pr-4">{isEn ? "Qty" : "Ilość"}</th>
                        <th className="py-2 pr-4">{isEn ? "Unit price" : "Cena jedn."}</th>
                        <th className="py-2 text-right">{isEn ? "Subtotal" : "Razem"}</th>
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
                              {l.isFromPrice ? (isEn ? "from " : "od ") : ""}
                              {l.unitPrice} PLN
                            </td>
                            <td className="py-2.5 text-right font-semibold tabular-nums">
                              {l.subtotal} PLN
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
                  <div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {isEn
                        ? "Estimate based on base/unit rates (transport up to 15 km from Radom is free). Clicking the button opens /contact with this summary pre-filled — to share the image plan, click Download PNG and attach it via email or Messenger." : "Kwota szacunkowa wg stawek katalogu (transport do 15 km od Radomia gratis). Przycisk otwiera formularz /kontakt z gotową listą — aby wysłać obraz planu, pobierz PNG i dołącz go w mailu lub na Messengerze."}
                    </p>
                    <p className="text-2xl font-bold text-sky-800 dark:text-emerald-400 mt-1 tabular-nums">
                      {quote.hasFromPrices ? (isEn ? "from " : "od ") : ""}
                      {quote.totalPln} PLN
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button type="button" variant="outline" onClick={() => setStep(2)}>
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      {isEn ? "Edit photo / size" : "Zmień zdjęcie / wymiary"}
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      onClick={handleSendToContact}
                      className="btn-gradient text-white font-semibold"
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {isEn ? "Continue to inquiry form" : "Przejdź do zapytania o termin"}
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
