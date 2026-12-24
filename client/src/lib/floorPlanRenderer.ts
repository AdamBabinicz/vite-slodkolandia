import type { LayoutContext, PlacedItem, SceneType, TerrainInput } from "@/lib/layoutAdvisor";

export interface FloorPlanTexts {
  locale: string;
  tentInterior: (tables: number, chairs: number) => string;
  blower: string;
  overflowBanner: (count: number) => string;
  entrance: string;
  power: string;
  legendTent: string;
  legendFurniture: string;
  legendInflatable: string;
  legendFood: string;
  legendOverflow: string;
  engineRules: string;
  pngTitle: string;
  pngRefPhoto: string;
  pngEstimateTitle: string;
}

export interface FloorPlanBox {
  instanceId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlanMetrics {
  canvasW: number;
  canvasH: number;
  ox: number;
  oy: number;
  pw: number;
  ph: number;
  pxPerM: number;
}

export interface InteriorStats {
  tableCount: number;
  chairCount: number;
  overflowTables: number;
  overflowChairs: number;
  maxTablesInTents: number;
  maxChairsInTents: number;
}

export interface QuoteSummaryLine {
  label: string;
  quantity: number;
  subtotalText: string;
}

export interface QuoteSummaryForPng {
  lines: QuoteSummaryLine[];
  totalText: string;
  warnings: string[];
  advisorMode: "rules" | "onnx";
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function getPlanMetrics(
  canvasW: number,
  canvasH: number,
  terrain: TerrainInput
): PlanMetrics {
  const padLeft = 64;
  const padRight = 32;
  const padTop = 58;
  const padBottom = 64;
  const availW = Math.max(120, canvasW - padLeft - padRight);
  const availH = Math.max(120, canvasH - padTop - padBottom);
  const tw = Math.max(4, terrain.widthM);
  const td = Math.max(4, terrain.depthM);
  const pxPerM = Math.min(availW / tw, availH / td);
  const pw = tw * pxPerM;
  const ph = td * pxPerM;
  const ox = padLeft + (availW - pw) / 2;
  const oy = padTop + (availH - ph) / 2;
  return { canvasW, canvasH, ox, oy, pw, ph, pxPerM };
}

function getSafetyMarginM(kind: PlacedItem["renderKind"]): number {
  switch (kind) {
    case "inflatable":
      return 1.0;
    case "tent":
      return 0.5;
    case "food":
      return 0.5;
    case "table":
      return 0.35;
    case "chair":
      return 0.1;
  }
}

function shortItemLabel(raw: string, item: PlacedItem): string {
  const base = raw
    .replace(/\s*\(do\s+\d+\s+os[oó]b\)/i, "")
    .replace(/\s*\(up\s+to\s+\d+\s+guests\)/i, "")
    .replace(/\s*\(\d+[,.]?\d*\s*[×x]\s*\d+[,.]?\d*\s*(m|cm)\)/i, "")
    .trim();
  return base || item.offerId;
}

function getItemRectM(item: PlacedItem, terrain: TerrainInput) {
  const cx = item.xNorm * terrain.widthM;
  const frontY = item.yNorm * terrain.depthM;
  const x0 = cx - item.widthM / 2;
  const y0 = frontY - item.depthM;
  return { x0, y0, x1: x0 + item.widthM, y1: frontY, cx, frontY };
}

function detectCollisions(items: PlacedItem[], terrain: TerrainInput): Set<string> {
  const colliding = new Set<string>();
  const rects = items.map((it) => ({ id: it.instanceId, r: getItemRectM(it, terrain) }));
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].r;
      const b = rects[j].r;
      const overlapX = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const overlapY = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (overlapX > 0.08 && overlapY > 0.08) {
        colliding.add(rects[i].id);
        colliding.add(rects[j].id);
      }
    }
  }
  return colliding;
}

function drawRulerLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  text: string,
  color: string,
  bgColor: string,
  vertical: boolean
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const tick = 6;
  ctx.beginPath();
  if (vertical) {
    ctx.moveTo(x1 - tick, y1);
    ctx.lineTo(x1 + tick, y1);
    ctx.moveTo(x2 - tick, y2);
    ctx.lineTo(x2 + tick, y2);
  } else {
    ctx.moveTo(x1, y1 - tick);
    ctx.lineTo(x1, y1 + tick);
    ctx.moveTo(x2, y2 - tick);
    ctx.lineTo(x2, y2 + tick);
  }
  ctx.stroke();

  ctx.font = "700 13px Inter, system-ui, sans-serif";
  const tw = ctx.measureText(text).width;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;

  ctx.translate(mx, my);
  if (vertical) ctx.rotate(-Math.PI / 2);
  roundRectPath(ctx, -tw / 2 - 8, -11, tw + 16, 22, 6);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0.5);
  ctx.restore();
}

function drawSingleTableWithChairs(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tw: number,
  th: number,
  chairsPerTable: number,
  isOverflow: boolean,
  isDark: boolean
) {
  const chairW = Math.max(4, tw * (0.48 / 1.8));
  const chairH = Math.max(4, th * (0.48 / 0.75));
  const gap = Math.max(2, th * 0.14);

  const topCount = Math.ceil(chairsPerTable / 2);
  const botCount = Math.floor(chairsPerTable / 2);

  ctx.save();
  ctx.fillStyle = isOverflow
    ? isDark
      ? "rgba(251, 146, 60, 0.45)"
      : "rgba(249, 115, 22, 0.35)"
    : isDark
      ? "rgba(148, 163, 184, 0.52)"
      : "rgba(100, 116, 139, 0.38)";
  ctx.strokeStyle = isOverflow ? "#ea580c" : isDark ? "#cbd5e1" : "#475569";
  ctx.lineWidth = 1;

  for (let i = 0; i < topCount; i++) {
    const cx = tx + ((i + 0.5) / topCount) * tw - chairW / 2;
    roundRectPath(ctx, cx, ty - chairH - gap, chairW, chairH, 2);
    ctx.fill();
    ctx.stroke();
  }
  for (let i = 0; i < botCount; i++) {
    const cx = tx + ((i + 0.5) / botCount) * tw - chairW / 2;
    roundRectPath(ctx, cx, ty + th + gap, chairW, chairH, 2);
    ctx.fill();
    ctx.stroke();
  }

  roundRectPath(ctx, tx, ty, tw, th, 3);
  ctx.fillStyle = isOverflow
    ? isDark
      ? "#431407"
      : "#ffedd5"
    : isDark
      ? "#1e293b"
      : "#f8fafc";
  ctx.fill();
  ctx.lineWidth = isOverflow ? 1.8 : 1.3;
  ctx.strokeStyle = isOverflow ? "#f97316" : isDark ? "#94a3b8" : "#334155";
  if (isOverflow) ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.restore();
}

function drawTentInterior(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pxPerM: number,
  tablesHere: number,
  chairsHere: number,
  isDark: boolean,
  texts: FloorPlanTexts
) {
  if (tablesHere <= 0 && chairsHere <= 0) return;

  const tw = 1.8 * pxPerM;
  const th = 0.75 * pxPerM;
  const innerPadX = Math.max(8, w * 0.08);
  const innerPadTop = Math.max(22, h * 0.16);
  const innerPadBot = Math.max(20, h * 0.14);
  const availW = Math.max(10, w - innerPadX * 2);
  const availH = Math.max(10, h - innerPadTop - innerPadBot);

  if (tablesHere > 0) {
    const cols = availW >= tw * 2.25 ? 2 : 1;
    const rows = Math.max(1, Math.ceil(tablesHere / cols));
    const cellW = availW / cols;
    const cellH = availH / rows;
    const maxChairsPerTable = chairsHere > 0 ? Math.min(6, Math.ceil(chairsHere / tablesHere)) : 0;
    let drawnChairs = 0;

    for (let i = 0; i < tablesHere; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const drawTW = Math.min(tw, cellW * 0.86);
      const drawTH = Math.min(th, cellH * 0.42);
      const tx = x + innerPadX + c * cellW + (cellW - drawTW) / 2;
      const ty = y + innerPadTop + r * cellH + (cellH - drawTH) / 2;
      const chHere = Math.min(maxChairsPerTable, Math.max(0, chairsHere - drawnChairs));
      drawnChairs += chHere;
      drawSingleTableWithChairs(ctx, tx, ty, drawTW, drawTH, chHere, false, isDark);
    }
  } else if (chairsHere > 0) {
    const cols = Math.max(3, Math.min(8, Math.ceil(Math.sqrt(chairsHere * (availW / Math.max(1, availH))))));
    const rows = Math.max(1, Math.ceil(chairsHere / cols));
    const cs = Math.max(3, Math.min(0.45 * pxPerM, (availW / cols) * 0.65, (availH / rows) * 0.65));
    for (let i = 0; i < chairsHere; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const cx = x + innerPadX + (c + 0.5) * (availW / cols) - cs / 2;
      const cy = y + innerPadTop + (r + 0.5) * (availH / rows) - cs / 2;
      ctx.fillStyle = isDark ? "rgba(148,163,184,0.65)" : "rgba(71,85,105,0.45)";
      roundRectPath(ctx, cx, cy, cs, cs, 2);
      ctx.fill();
    }
  }

  const infoText = texts.tentInterior(tablesHere, chairsHere);
  ctx.save();
  ctx.font = `600 ${Math.max(10, Math.min(12, Math.round(w * 0.065)))}px Inter, system-ui, sans-serif`;
  const itw = ctx.measureText(infoText).width;
  const bh = 18;
  roundRectPath(ctx, x + (w - itw - 14) / 2, y + h - bh - 5, itw + 14, bh, 9);
  ctx.fillStyle = isDark ? "rgba(15, 23, 42, 0.85)" : "rgba(15, 23, 42, 0.78)";
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(infoText, x + w / 2, y + h - bh / 2 - 4.5);
  ctx.restore();
}

export function renderFloorPlanScene(opts: {
  canvas: HTMLCanvasElement;
  items: PlacedItem[];
  labels: Record<string, string>;
  terrain: TerrainInput;
  interior: InteriorStats;
  sceneType: SceneType;
  selectedId: string | null;
  showLabels: boolean;
  isDark: boolean;
  texts: FloorPlanTexts;
  advisorMode: "rules" | "onnx";
  layoutContext?: LayoutContext;
}): FloorPlanBox[] {
  const {
    canvas,
    items,
    labels,
    terrain,
    interior,
    sceneType,
    selectedId,
    showLabels,
    isDark,
    texts,
    advisorMode,
    layoutContext,
  } = opts;

  const ctx = canvas.getContext("2d");
  if (!ctx) return [];

  const cw = 1280;
  const ch = 760;
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  const m = getPlanMetrics(cw, ch, terrain);
  const bg = isDark ? "#0f172a" : "#f8fafc";
  const lawnFill =
    sceneType === "indoor"
      ? isDark
        ? "#1e293b"
        : "#f1f5f9"
      : isDark
        ? "#12261e"
        : "#eef8f0";
  const gridMinor =
    sceneType === "indoor"
      ? isDark
        ? "rgba(148,163,184,0.10)"
        : "rgba(100,116,139,0.14)"
      : isDark
        ? "rgba(52,211,153,0.10)"
        : "rgba(22,163,74,0.14)";
  const gridMajor =
    sceneType === "indoor"
      ? isDark
        ? "rgba(148,163,184,0.22)"
        : "rgba(71,85,105,0.28)"
      : isDark
        ? "rgba(52,211,153,0.24)"
        : "rgba(22,101,52,0.28)";
  const borderCol = isDark ? "#334155" : "#64748b";
  const rulerCol = isDark ? "#cbd5e1" : "#1e293b";

  // 1. Tło arkusza
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);

  // 2. Teren w skali 1:1
  roundRectPath(ctx, m.ox, m.oy, m.pw, m.ph, 4);
  ctx.fillStyle = lawnFill;
  ctx.fill();

  // Siatka 1 m i co 5 m
  ctx.save();
  ctx.beginPath();
  ctx.rect(m.ox, m.oy, m.pw, m.ph);
  ctx.clip();

  const twInt = Math.ceil(terrain.widthM);
  const tdInt = Math.ceil(terrain.depthM);
  for (let gx = 1; gx < twInt; gx++) {
    const px = m.ox + gx * m.pxPerM;
    ctx.strokeStyle = gx % 5 === 0 ? gridMajor : gridMinor;
    ctx.lineWidth = gx % 5 === 0 ? 1.25 : 0.75;
    ctx.beginPath();
    ctx.moveTo(px, m.oy);
    ctx.lineTo(px, m.oy + m.ph);
    ctx.stroke();
  }
  for (let gy = 1; gy < tdInt; gy++) {
    const py = m.oy + gy * m.pxPerM;
    ctx.strokeStyle = gy % 5 === 0 ? gridMajor : gridMinor;
    ctx.lineWidth = gy % 5 === 0 ? 1.25 : 0.75;
    ctx.beginPath();
    ctx.moveTo(m.ox, py);
    ctx.lineTo(m.ox + m.pw, py);
    ctx.stroke();
  }
  ctx.restore();

  // Obramowanie działki
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(m.ox, m.oy, m.pw, m.ph);

  // Linijki zewnętrzne
  drawRulerLine(
    ctx,
    m.ox,
    m.oy - 22,
    m.ox + m.pw,
    m.oy - 22,
    `${terrain.widthM} m`,
    rulerCol,
    bg,
    false
  );
  drawRulerLine(
    ctx,
    m.ox - 24,
    m.oy,
    m.ox - 24,
    m.oy + m.ph,
    `${terrain.depthM} m`,
    rulerCol,
    bg,
    true
  );

  // Przypisanie stołów i krzeseł do namiotów
  const tents = items.filter((it) => it.renderKind === "tent");
  const tentCapacity = (it: PlacedItem) => (Math.max(it.widthM, it.depthM) >= 9 ? { t: 8, c: 60 } : { t: 4, c: 30 });
  let remTables = interior.tableCount;
  let remChairs = interior.chairCount;
  const tentAlloc = new Map<string, { t: number; c: number }>();
  for (const tent of tents) {
    const cap = tentCapacity(tent);
    const tHere = Math.min(cap.t, remTables);
    const cHere = Math.min(cap.c, remChairs);
    remTables -= tHere;
    remChairs -= cHere;
    tentAlloc.set(tent.instanceId, { t: tHere, c: cHere });
  }

  // Wykrywanie kolizji
  const collisions = detectCollisions(items, terrain);

  // 3. Strefy bezpieczeństwa (pod elementami)
  for (const item of items) {
    const r = getItemRectM(item, terrain);
    const sm = getSafetyMarginM(item.renderKind);
    const sx = m.ox + (r.x0 - sm) * m.pxPerM;
    const sy = m.oy + (r.y0 - sm) * m.pxPerM;
    const sw = (item.widthM + sm * 2) * m.pxPerM;
    const sh = (item.depthM + sm * 2) * m.pxPerM;

    ctx.save();
    roundRectPath(ctx, sx, sy, sw, sh, 8);
    if (item.renderKind === "inflatable") {
      ctx.fillStyle = isDark ? "rgba(244, 63, 94, 0.12)" : "rgba(244, 63, 94, 0.08)";
      ctx.strokeStyle = isDark ? "rgba(251, 113, 133, 0.55)" : "rgba(225, 29, 72, 0.45)";
    } else {
      ctx.fillStyle = isDark ? "rgba(56, 189, 248, 0.07)" : "rgba(2, 132, 199, 0.05)";
      ctx.strokeStyle = isDark ? "rgba(125, 211, 252, 0.40)" : "rgba(2, 132, 199, 0.30)";
    }
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Rysowanie obiektów w kolejności warstw
  const ordered = [...items].sort((a, b) => a.layerOrder - b.layerOrder);
  const boxes: FloorPlanBox[] = [];

  for (const item of ordered) {
    const r = getItemRectM(item, terrain);
    const x = m.ox + r.x0 * m.pxPerM;
    const y = m.oy + r.y0 * m.pxPerM;
    const w = item.widthM * m.pxPerM;
    const h = item.depthM * m.pxPerM;
    const isSel = selectedId === item.instanceId;
    const isCol = collisions.has(item.instanceId);

    ctx.save();
    if (item.renderKind === "tent") {
      // Cień rzutowany lekki
      ctx.fillStyle = isDark ? "rgba(0,0,0,0.32)" : "rgba(15,23,42,0.10)";
      roundRectPath(ctx, x + 5, y + 6, w, h, 8);
      ctx.fill();

      // Dach półprzezroczysty
      roundRectPath(ctx, x, y, w, h, 8);
      ctx.fillStyle = isDark ? "rgba(30, 41, 59, 0.90)" : "rgba(255, 255, 255, 0.92)";
      ctx.fill();

      // Linie kalenicy dachu (symbol architektoniczny namiotu)
      ctx.strokeStyle = isDark ? "rgba(148,163,184,0.20)" : "rgba(148,163,184,0.32)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 8);
      ctx.lineTo(x + w / 2, y + h / 2);
      ctx.lineTo(x + w - 8, y + 8);
      ctx.moveTo(x + 8, y + h - 8);
      ctx.lineTo(x + w / 2, y + h / 2);
      ctx.lineTo(x + w - 8, y + h - 8);
      ctx.stroke();

      // Wnętrze: realne stoły i krzesła
      const alloc = tentAlloc.get(item.instanceId) || { t: 0, c: 0 };
      drawTentInterior(ctx, x, y, w, h, m.pxPerM, alloc.t, alloc.c, isDark, texts);

      // Obrys ścian namiotu
      roundRectPath(ctx, x, y, w, h, 8);
      ctx.lineWidth = isCol ? 3.5 : isSel ? 3.5 : 2.5;
      ctx.strokeStyle = isCol ? "#ef4444" : isSel ? "#10b981" : isDark ? "#38bdf8" : "#0284c7";
      ctx.stroke();

      // Strzałka wejścia zgodnie z wybraną stroną działki
      const tentEnt = layoutContext?.entrance ?? "bottom";
      const doorW = Math.max(16, Math.min(w * 0.6, w * 0.22));
      const doorH = Math.max(16, Math.min(h * 0.6, h * 0.22));
      ctx.fillStyle = isDark ? "#0f172a" : "#ffffff";
      if (tentEnt === "top") {
        ctx.fillRect(x + w / 2 - doorW / 2, y - 3, doorW, 6);
      } else if (tentEnt === "left") {
        ctx.fillRect(x - 3, y + h / 2 - doorH / 2, 6, doorH);
      } else if (tentEnt === "right") {
        ctx.fillRect(x + w - 3, y + h / 2 - doorH / 2, 6, doorH);
      } else {
        ctx.fillRect(x + w / 2 - doorW / 2, y + h - 3, doorW, 6);
      }
      ctx.fillStyle = isCol ? "#ef4444" : isSel ? "#10b981" : isDark ? "#38bdf8" : "#0284c7";
      ctx.beginPath();
      if (tentEnt === "top") {
        ctx.moveTo(x + w / 2, y - 9);
        ctx.lineTo(x + w / 2 - 6, y - 1);
        ctx.lineTo(x + w / 2 + 6, y - 1);
      } else if (tentEnt === "left") {
        ctx.moveTo(x - 9, y + h / 2);
        ctx.lineTo(x - 1, y + h / 2 - 6);
        ctx.lineTo(x - 1, y + h / 2 + 6);
      } else if (tentEnt === "right") {
        ctx.moveTo(x + w + 9, y + h / 2);
        ctx.lineTo(x + w + 1, y + h / 2 - 6);
        ctx.lineTo(x + w + 1, y + h / 2 + 6);
      } else {
        ctx.moveTo(x + w / 2, y + h + 9);
        ctx.lineTo(x + w / 2 - 6, y + h + 1);
        ctx.lineTo(x + w / 2 + 6, y + h + 1);
      }
      ctx.closePath();
      ctx.fill();
    } else if (item.renderKind === "inflatable") {
      roundRectPath(ctx, x, y, w, h, 14);
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, isDark ? "#7c2d12" : "#ffedd5");
      grad.addColorStop(0.5, isDark ? "#9a3412" : "#fed7aa");
      grad.addColorStop(1, isDark ? "#831843" : "#fce7f3");
      ctx.fillStyle = grad;
      ctx.fill();

      // Pasy zjeżdżalni w środku
      const laneW = (w * 0.56) / 3;
      const lx0 = x + w * 0.22;
      const colors = ["#ef4444", "#eab308", "#3b82f6"];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = isDark ? "rgba(255,255,255,0.12)" : colors[i] + "28";
        ctx.fillRect(lx0 + i * laneW + 2, y + h * 0.16, laneW - 4, h * 0.68);
      }

      // 4 wieżyczki narożne
      const tr = Math.max(6, Math.min(w, h) * 0.10);
      const corners = [
        [x + tr * 0.6, y + tr * 0.6],
        [x + w - tr * 0.6, y + tr * 0.6],
        [x + tr * 0.6, y + h - tr * 0.6],
        [x + w - tr * 0.6, y + h - tr * 0.6],
      ];
      ctx.fillStyle = "#f97316";
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, tr * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Znak dmuchawy z tyłu
      ctx.font = "700 10px Inter, system-ui, sans-serif";
      ctx.fillStyle = isDark ? "#fecdd3" : "#9f1239";
      ctx.textAlign = "center";
      ctx.fillText(texts.blower, x + w / 2, y + 14);

      roundRectPath(ctx, x, y, w, h, 14);
      ctx.lineWidth = isCol ? 3.5 : isSel ? 3.5 : 2.5;
      ctx.strokeStyle = isCol ? "#ef4444" : isSel ? "#10b981" : "#ea580c";
      ctx.stroke();
    } else if (item.renderKind === "food") {
      const isPopcorn = item.offerId.includes("popcorn");
      const isFountain = item.offerId.includes("fontanna");
      const fill = isFountain
        ? isDark
          ? "#451a03"
          : "#fef3c7"
        : isPopcorn
          ? isDark
            ? "#7f1d1d"
            : "#fee2e2"
          : isDark
            ? "#831843"
            : "#fce7f3";
      const stroke = isCol
        ? "#ef4444"
        : isSel
          ? "#10b981"
          : isFountain
            ? "#b45309"
            : isPopcorn
              ? "#dc2626"
              : "#db2777";

      roundRectPath(ctx, x, y, w, h, 6);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = isCol || isSel ? 3 : 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.font = `700 ${Math.max(9, Math.min(12, Math.round(w * 0.22)))}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = isDark ? "#f8fafc" : "#1e293b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isFountain ? "F" : isPopcorn ? "P" : "W", x + w / 2, y + h / 2 + 0.5);
    } else if (item.renderKind === "table") {
      drawSingleTableWithChairs(ctx, x, y, w, h, 6, tents.length > 0, isDark);
    }

    // Etykieta obiektu
    if (showLabels) {
      const raw = labels[item.labelKey] || item.offerId;
      const baseLbl = shortItemLabel(raw, item);
      const dimRe = new RegExp(`${item.widthM}\\s*[×x]\\s*${item.depthM}`);
      const lbl = dimRe.test(baseLbl) ? baseLbl : `${baseLbl} (${item.widthM}×${item.depthM} m)`;
      ctx.save();
      ctx.font = "600 11px Inter, system-ui, sans-serif";
      const tw = ctx.measureText(lbl).width;
      const bw = tw + 14;
      const bh = 20;
      const lx = Math.max(m.ox + 2, Math.min(m.ox + m.pw - bw - 2, x + w / 2 - bw / 2));
      const ly = item.renderKind === "tent" ? y + 6 : Math.max(m.oy + 2, y - bh - 5);
      roundRectPath(ctx, lx, ly, bw, bh, 999);
      ctx.fillStyle = isCol
        ? "rgba(185, 28, 28, 0.92)"
        : isSel
          ? "rgba(6, 95, 70, 0.94)"
          : "rgba(15, 23, 42, 0.84)";
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(lbl, lx + bw / 2, ly + bh / 2 + 0.5);
      ctx.restore();
    }

    // Uchwyty narożne dla zaznaczonego
    if (isSel) {
      const hs = 6;
      ctx.fillStyle = "#10b981";
      ctx.fillRect(x - hs / 2, y - hs / 2, hs, hs);
      ctx.fillRect(x + w - hs / 2, y - hs / 2, hs, hs);
      ctx.fillRect(x - hs / 2, y + h - hs / 2, hs, hs);
      ctx.fillRect(x + w - hs / 2, y + h - hs / 2, hs, hs);
    }

    ctx.restore();
    boxes.push({ instanceId: item.instanceId, x, y, w, h });
  }

  // 5. Pasek nadmiarowych stołów (gdy przekroczono pojemność namiotów)
  if (interior.overflowTables > 0 && tents.length > 0) {
    const availW = Math.max(16, m.pw - 16);
    const ow = Math.min(Math.max(22, 1.8 * m.pxPerM), availW);
    const oh = Math.max(10, 0.75 * m.pxPerM);
    const gap = Math.max(8, 0.5 * m.pxPerM);
    const maxByWidth = Math.max(1, Math.floor((availW + gap) / (ow + gap)));
    const showMax = Math.min(interior.overflowTables, 8, maxByWidth);
    const totalW = showMax * ow + (showMax - 1) * gap;
    const oxStart = m.ox + Math.max(0, (m.pw - totalW) / 2);
    const oyRow = Math.max(m.oy + 28, m.oy + m.ph - oh - 28);

    for (let i = 0; i < showMax; i++) {
      drawSingleTableWithChairs(ctx, oxStart + i * (ow + gap), oyRow, ow, oh, 0, true, isDark);
    }
    const overText = texts.overflowBanner(interior.overflowTables);
    ctx.save();
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    const maxBannerW = cw - 16;
    const tw = ctx.measureText(overText).width;
    const bannerW = Math.min(tw + 18, maxBannerW);
    const bannerX = Math.max(8, Math.min(cw - bannerW - 8, m.ox + (m.pw - bannerW) / 2));
    roundRectPath(ctx, bannerX, oyRow - 25, bannerW, 20, 999);
    ctx.fillStyle = "rgba(194, 65, 12, 0.94)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(overText, bannerX + bannerW / 2, oyRow - 14.5, Math.max(20, bannerW - 14));
    ctx.restore();
  }

  // 5b. Znaczniki wejścia i punktu zasilania (odsunięte od linijek i siebie)
  if (layoutContext) {
    ctx.save();
    ctx.font = "700 10px Inter, system-ui, sans-serif";
    const entText = texts.entrance;
    const pwrText = texts.power;
    const etw = ctx.measureText(entText).width + 14;
    const ptw = ctx.measureText(pwrText).width + 12;
    const eth = 20;
    const pth = 18;

    const entPos: Record<LayoutContext["entrance"], [number, number]> = {
      bottom: [m.ox + m.pw * 0.5, m.oy + m.ph + 12],
      top: [m.ox + m.pw * 0.5, m.oy + 14],
      left: [m.ox + etw / 2 + 4, m.oy + m.ph * 0.5],
      right: [m.ox + m.pw - etw / 2 - 4, m.oy + m.ph * 0.5],
    };
    const pwrPos: Record<LayoutContext["powerCorner"], [number, number]> = {
      left: [m.ox + ptw / 2 + 4, m.oy + Math.max(13, m.ph * 0.22)],
      right: [m.ox + m.pw - ptw / 2 - 4, m.oy + Math.max(13, m.ph * 0.22)],
      top: [m.ox + Math.max(ptw / 2 + 4, m.pw * 0.22), m.oy + 13],
      bottom: [m.ox + Math.max(ptw / 2 + 4, m.pw * 0.22), m.oy + m.ph + 12],
    };
    const [ex, ey] = entPos[layoutContext.entrance];
    let [px, py] = pwrPos[layoutContext.powerCorner];

    // Rozsuń znaczniki, jeśli leżą na tej samej krawędzi i nachodzą na siebie
    const overlapX = Math.abs(px - ex) < (etw + ptw) / 2 + 6;
    const overlapY = Math.abs(py - ey) < (eth + pth) / 2 + 4;
    if (overlapX && overlapY) {
      if (layoutContext.powerCorner === "left" || layoutContext.powerCorner === "right") {
        py = Math.max(m.oy + pth / 2 + 4, ey - eth / 2 - pth / 2 - 6);
        if (Math.abs(py - ey) < (eth + pth) / 2 + 4) {
          py = Math.min(m.oy + m.ph - pth / 2 - 4, ey + eth / 2 + pth / 2 + 6);
        }
      } else {
        px = Math.max(m.ox + ptw / 2 + 4, ex - etw / 2 - ptw / 2 - 8);
      }
    }

    roundRectPath(ctx, ex - etw / 2, ey - eth / 2, etw, eth, 6);
    ctx.fillStyle = "#059669";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(entText, ex, ey + 0.5);

    roundRectPath(ctx, px - ptw / 2, py - pth / 2, ptw, pth, 6);
    ctx.fillStyle = "#d97706";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(pwrText, px, py + 0.5);
    ctx.restore();
  }

  // 6. Legenda na dole arkusza
  const legendY = ch - 30;
  const entries = [
    { color: "#0284c7", label: texts.legendTent },
    { color: "#64748b", label: texts.legendFurniture },
    { color: "#ea580c", label: texts.legendInflatable },
    { color: "#db2777", label: texts.legendFood },
    ...(interior.overflowTables > 0
      ? [{ color: "#f97316", label: texts.legendOverflow }]
      : []),
  ];
  let lx = 32;
  ctx.font = "600 12px Inter, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  for (const e of entries) {
    ctx.fillStyle = e.color;
    roundRectPath(ctx, lx, legendY - 6, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = isDark ? "#cbd5e1" : "#334155";
    ctx.textAlign = "left";
    ctx.fillText(e.label, lx + 18, legendY + 0.5);
    lx += 18 + ctx.measureText(e.label).width + 20;
  }

  // Znak wodny i skala po prawej
  ctx.textAlign = "right";
  ctx.fillStyle = isDark ? "#94a3b8" : "#64748b";
  ctx.font = "600 11px Inter, system-ui, sans-serif";
  const engineTag = advisorMode === "onnx" ? "AI ONNX v2" : texts.engineRules;
  ctx.fillText(
    `slodkolandia.cba.pl • ${terrain.widthM}×${terrain.depthM} m (${(terrain.widthM * terrain.depthM).toFixed(0)} m²) • ${engineTag}`,
    cw - 32,
    legendY + 0.5
  );

  return boxes;
}

export function hitTestFloorPlanBox(
  boxes: FloorPlanBox[],
  px: number,
  py: number
): string | null {
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      return b.instanceId;
    }
  }
  return null;
}

export function exportCompositePlanPng(opts: {
  planCanvas: HTMLCanvasElement;
  terrain: TerrainInput;
  photoImg: HTMLImageElement | null;
  quote: QuoteSummaryForPng;
  texts: FloorPlanTexts;
}): string {
  const { planCanvas, terrain, photoImg, quote, texts } = opts;
  const W = 1600;
  const H = 960;
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d");
  if (!ctx) return planCanvas.toDataURL("image/png");

  // Czyste jasne tło do wydruku / maila / Messengera
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Nagłówek
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, W, 76);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 24px Inter, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(
    texts.pngTitle,
    32,
    38
  );
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 15px Inter, system-ui, sans-serif";
  ctx.textAlign = "right";
  const area = Math.round(terrain.widthM * terrain.depthM);
  const dateStr = new Date().toLocaleDateString(texts.locale);
  ctx.fillText(`${terrain.widthM} × ${terrain.depthM} m (${area} m²) • ${dateStr}`, W - 32, 38);
  ctx.textAlign = "left";

  // Plan 2D (lewa część)
  const planX = 24;
  const planY = 98;
  const planW = 1140;
  const planH = Math.round(planW * (planCanvas.height / planCanvas.width));
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(planX - 1, planY - 1, planW + 2, planH + 2);
  ctx.drawImage(planCanvas, planX, planY, planW, planH);

  // Prawy panel (zdjęcie orientacyjne + wycena)
  const sideX = 1192;
  const sideW = W - sideX - 24;
  let curY = 98;

  if (photoImg) {
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 15px Inter, system-ui, sans-serif";
    ctx.fillText(
      texts.pngRefPhoto,
      sideX,
      curY + 10
    );
    curY += 28;
    const phH = 220;
    roundRectPath(ctx, sideX, curY, sideW, phH, 10);
    ctx.save();
    ctx.clip();
    const sr = photoImg.naturalWidth / Math.max(1, photoImg.naturalHeight);
    const dr = sideW / phH;
    let sx = 0;
    let sy = 0;
    let sw = photoImg.naturalWidth;
    let sh = photoImg.naturalHeight;
    if (sr > dr) {
      sw = sh * dr;
      sx = (photoImg.naturalWidth - sw) / 2;
    } else {
      sh = sw / dr;
      sy = (photoImg.naturalHeight - sh) / 2;
    }
    ctx.drawImage(photoImg, sx, sy, sw, sh, sideX, curY, sideW, phH);
    ctx.restore();
    roundRectPath(ctx, sideX, curY, sideW, phH, 10);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.stroke();
    curY += phH + 26;
  }

  // Lista zamówienia
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 16px Inter, system-ui, sans-serif";
  ctx.fillText(texts.pngEstimateTitle, sideX, curY + 10);
  curY += 32;

  ctx.font = "500 13px Inter, system-ui, sans-serif";
  for (const line of quote.lines.slice(0, 12)) {
    const label = line.label.length > 28 ? line.label.slice(0, 27) + "…" : line.label;
    ctx.fillStyle = "#334155";
    ctx.fillText(`${line.quantity}× ${label}`, sideX, curY);
    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "right";
    ctx.fillText(line.subtotalText, sideX + sideW, curY);
    ctx.textAlign = "left";
    curY += 24;
  }

  curY += 6;
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(sideX, curY);
  ctx.lineTo(sideX + sideW, curY);
  ctx.stroke();
  curY += 24;

  ctx.fillStyle = "#0369a1";
  ctx.font = "700 22px Inter, system-ui, sans-serif";
  ctx.fillText(quote.totalText, sideX, curY);
  curY += 34;

  if (quote.warnings.length > 0) {
    ctx.fillStyle = "#b45309";
    ctx.font = "600 12px Inter, system-ui, sans-serif";
    for (const w of quote.warnings.slice(0, 3)) {
      const wt = w.length > 52 ? w.slice(0, 51) + "…" : w;
      ctx.fillText(`! ${wt}`, sideX, curY);
      curY += 20;
    }
  }

  // Stopka kontaktowa
  ctx.fillStyle = "#64748b";
  ctx.font = "600 13px Inter, system-ui, sans-serif";
  ctx.fillText("Tel: +48 531 890 827  •  slodkolandia.cba.pl", sideX, H - 38);

  return out.toDataURL("image/png");
}