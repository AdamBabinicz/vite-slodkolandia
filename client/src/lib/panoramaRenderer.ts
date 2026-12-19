import type { PlacedItem, TerrainInput } from "./layoutAdvisor";

export interface LoadedAssetImage {
  img: HTMLImageElement;
  isCutout: boolean;
}

export interface RenderedBox {
  instanceId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneTone {
  brightness: number; // ~0.85..1.12
  warmOverlay: string;
}

export function loadImageWithFallback(
  primarySrc: string,
  fallbackSrc: string
): Promise<LoadedAssetImage> {
  const load = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load ${src}`));
      img.src = src;
    });

  if (primarySrc === fallbackSrc) {
    return load(fallbackSrc).then((img) => ({ img, isCutout: false }));
  }
  return load(primarySrc)
    .then((img) => ({ img, isCutout: primarySrc.endsWith(".webp") }))
    .catch(() => load(fallbackSrc).then((img) => ({ img, isCutout: false })));
}

export function sampleGroundTone(bg: HTMLImageElement): SceneTone {
  try {
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 24;
    const ctx = c.getContext("2d");
    if (!ctx) return { brightness: 1, warmOverlay: "rgba(0,0,0,0)" };
    ctx.drawImage(
      bg,
      0,
      bg.naturalHeight * 0.55,
      bg.naturalWidth,
      bg.naturalHeight * 0.45,
      0,
      0,
      48,
      24
    );
    const data = ctx.getImageData(0, 0, 48, 24).data;
    let r = 0;
    let g = 0;
    let b = 0;
    const count = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
    }
    r /= count;
    g /= count;
    b /= count;
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const brightness = Math.max(0.84, Math.min(1.12, 0.72 + luma * 0.55));
    const warmth = r - b;
    const warmOverlay =
      warmth > 18
        ? "rgba(255, 224, 165, 0.08)"
        : warmth < -12
          ? "rgba(180, 215, 255, 0.08)"
          : "rgba(0, 0, 0, 0)";
    return { brightness, warmOverlay };
  } catch {
    return { brightness: 1, warmOverlay: "rgba(0,0,0,0)" };
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function renderPanoramaScene(opts: {
  canvas: HTMLCanvasElement;
  background: HTMLImageElement;
  items: PlacedItem[];
  images: Record<string, LoadedAssetImage>;
  labels: Record<string, string>;
  terrain: TerrainInput;
  selectedId: string | null;
  showLabels: boolean;
  tone: SceneTone;
}): RenderedBox[] {
  const { canvas, background, items, images, labels, terrain, selectedId, showLabels, tone } = opts;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];

  const maxW = 1440;
  const aspect = Math.max(1.3, Math.min(3.2, background.naturalWidth / Math.max(1, background.naturalHeight)));
  const cw = Math.min(maxW, Math.max(800, background.naturalWidth));
  const ch = Math.round(cw / aspect);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  // 1. Tło terenu (zdjęcie klienta)
  ctx.save();
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(background, 0, 0, cw, ch);

  // Subtelna strefa robocza (trawnik) od 44% wysokości kadru
  const groundTop = ch * 0.44;
  const groundBottom = ch * 0.94;
  const groundH = groundBottom - groundTop;
  const pxPerMeterBase = (cw * 0.88) / Math.max(4, terrain.widthM);

  // 2. Sortowanie po głębokości (yNorm) i layerOrder
  const ordered = [...items].sort((a, b) => {
    if (Math.abs(a.yNorm - b.yNorm) > 0.03) return a.yNorm - b.yNorm;
    return a.layerOrder - b.layerOrder;
  });

  const boxes: RenderedBox[] = [];

  for (const item of ordered) {
    const loaded = images[item.offerId];
    const persp = 0.78 + item.yNorm * 0.28;
    const rawW = item.widthM * pxPerMeterBase * persp;
    const targetW = Math.max(cw * 0.09, Math.min(cw * 0.42, rawW));
    const imgRatio = loaded
      ? loaded.img.naturalHeight / Math.max(1, loaded.img.naturalWidth)
      : item.heightM / Math.max(0.5, item.widthM);
    const targetH = Math.max(
      ch * 0.11,
      Math.min(ch * 0.48, loaded?.isCutout ? targetW * imgRatio : targetW * 0.72)
    );

    const cx = item.xNorm * cw;
    const baseY = groundTop + item.yNorm * groundH;
    const x = cx - targetW / 2;
    const y = baseY - targetH;

    // Podwójny cień kontaktowy na ziemi (ambient + rdzeń)
    ctx.save();
    const ambH = Math.max(9, targetH * 0.095);
    const ambGrad = ctx.createRadialGradient(cx, baseY - 1, targetW * 0.06, cx, baseY - 1, targetW * 0.56);
    ambGrad.addColorStop(0, "rgba(10, 20, 15, 0.30)");
    ambGrad.addColorStop(0.7, "rgba(10, 20, 15, 0.12)");
    ambGrad.addColorStop(1, "rgba(10, 20, 15, 0)");
    ctx.fillStyle = ambGrad;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 1, targetW * 0.56, ambH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(8, 16, 12, 0.28)";
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 2, targetW * 0.40, Math.max(4, targetH * 0.045), 0, 0, Math.PI * 2);
    ctx.fill();
    if (selectedId === item.instanceId && loaded?.isCutout) {
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 1, targetW * 0.52, ambH * 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Rysowanie wycinka .webp lub eleganckiej karty fallback .avif
    ctx.save();
    ctx.filter = `brightness(${tone.brightness.toFixed(2)})`;
    if (loaded) {
      if (loaded.isCutout) {
        ctx.drawImage(loaded.img, x, y, targetW, targetH);
      } else {
        drawRoundedRect(ctx, x, y, targetW, targetH, 12);
        ctx.save();
        ctx.clip();
        // Cover-fit bez zniekształcania
        const srcRatio = loaded.img.naturalWidth / Math.max(1, loaded.img.naturalHeight);
        const dstRatio = targetW / Math.max(1, targetH);
        let sx = 0;
        let sy = 0;
        let sw = loaded.img.naturalWidth;
        let sh = loaded.img.naturalHeight;
        if (srcRatio > dstRatio) {
          sw = sh * dstRatio;
          sx = (loaded.img.naturalWidth - sw) / 2;
        } else {
          sh = sw / dstRatio;
          sy = (loaded.img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(loaded.img, sx, sy, sw, sh, x, y, targetW, targetH);
        if (tone.warmOverlay !== "rgba(0,0,0,0)") {
          ctx.fillStyle = tone.warmOverlay;
          ctx.fillRect(x, y, targetW, targetH);
        }
        ctx.restore();
        ctx.filter = "none";
        ctx.lineWidth = selectedId === item.instanceId ? 4 : 2.5;
        ctx.strokeStyle =
          selectedId === item.instanceId ? "#10b981" : "rgba(255, 255, 255, 0.92)";
        ctx.stroke();
      }
    } else {
      drawRoundedRect(ctx, x, y, targetW, targetH, 12);
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fill();
    }
    ctx.restore();

    // Etykieta nad lub pod elementem
    if (showLabels) {
      const rawLabel = labels[item.labelKey] || item.offerId;
      const dimRe = new RegExp(`${item.widthM}\\s*[×x]\\s*${item.depthM}`);
      const text = dimRe.test(rawLabel)
        ? rawLabel
        : `${rawLabel} (${item.widthM}×${item.depthM} m)`;
      ctx.save();
      ctx.font = `600 ${Math.max(12, Math.round(cw * 0.012))}px Inter, system-ui, sans-serif`;
      const tw = ctx.measureText(text).width;
      const padX = 10;
      const lh = Math.max(22, Math.round(cw * 0.021));
      const lx = Math.max(6, Math.min(cw - tw - padX * 2 - 6, cx - tw / 2 - padX));
      const ly = Math.max(6, y - lh - 6);
      drawRoundedRect(ctx, lx, ly, tw + padX * 2, lh, 999);
      ctx.fillStyle = selectedId === item.instanceId ? "rgba(6, 95, 70, 0.92)" : "rgba(15, 23, 42, 0.82)";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(text, lx + padX, ly + lh / 2 + 0.5);
      ctx.restore();
    }

    boxes.push({ instanceId: item.instanceId, x, y, w: targetW, h: targetH });
  }

  // 3. Dyskretna skala w lewym dolnym rogu
  const scaleText = `${terrain.widthM} × ${terrain.depthM} m`;
  ctx.save();
  ctx.font = `600 ${Math.max(12, Math.round(cw * 0.0125))}px Inter, system-ui, sans-serif`;
  const stw = ctx.measureText(scaleText).width;
  const bh = Math.max(26, Math.round(cw * 0.024));
  drawRoundedRect(ctx, 14, ch - bh - 14, stw + 24, bh, 8);
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.textBaseline = "middle";
  ctx.fillText(scaleText, 26, ch - bh / 2 - 14 + 0.5);
  ctx.restore();

  ctx.restore();
  return boxes;
}

export function hitTestBox(
  boxes: RenderedBox[],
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

export function getGroundBounds() {
  return { topNorm: 0.44, bottomNorm: 0.94 };
}
