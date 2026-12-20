import type * as OrtModule from "onnxruntime-web/wasm";

const SCENE_MODEL_URL = "/models/scene_classifier.onnx?v=1";
const ORT_WASM_CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const INPUT_SIZE = 224;
const MEAN = [0.485, 0.456, 0.406] as const;
const STD = [0.229, 0.224, 0.225] as const;

export interface ScenePrediction {
  label: "indoor" | "outdoor" | "uncertain";
  indoorPct: number;
  outdoorPct: number;
}

let ortRef: typeof OrtModule | null = null;
let sessionPromise: Promise<OrtModule.InferenceSession> | null = null;

async function getSceneSession(): Promise<{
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
      return ort.InferenceSession.create(SCENE_MODEL_URL, {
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

function preprocessImage(img: HTMLImageElement): Float32Array {
  // Resize krotszego boku do 256 + centralny crop 224x224 (1:1 z torchvision)
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const scale = 256 / Math.min(natW, natH);
  const scaledW = Math.max(INPUT_SIZE, Math.round(natW * scale));
  const scaledH = Math.max(INPUT_SIZE, Math.round(natH * scale));
  const sx = Math.floor((scaledW - INPUT_SIZE) / 2);
  const sy = Math.floor((scaledH - INPUT_SIZE) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = scaledW;
  canvas.height = scaledH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  ctx.drawImage(img, 0, 0, scaledW, scaledH);
  const { data } = ctx.getImageData(sx, sy, INPUT_SIZE, INPUT_SIZE);

  const plane = INPUT_SIZE * INPUT_SIZE;
  const out = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    out[i] = (r - MEAN[0]) / STD[0];
    out[plane + i] = (g - MEAN[1]) / STD[1];
    out[2 * plane + i] = (b - MEAN[2]) / STD[2];
  }
  return out;
}

export async function classifyTerrainPhoto(
  img: HTMLImageElement
): Promise<ScenePrediction> {
  const { ort, session } = await getSceneSession();
  const input = preprocessImage(img);
  const tensor = new ort.Tensor("float32", input, [1, 3, INPUT_SIZE, INPUT_SIZE]);
  const outputs = await session.run({ image: tensor });
  const io = outputs.io_probs?.data as Float32Array | undefined;
  const pIn = io ? Math.max(0, Math.min(1, Number(io[0]))) : 0.5;
  const pOut = io ? Math.max(0, Math.min(1, Number(io[1]))) : 0.5;
  const label: ScenePrediction["label"] =
    pOut >= 0.6 ? "outdoor" : pIn >= 0.6 ? "indoor" : "uncertain";

  return {
    label,
    indoorPct: Math.round(pIn * 100),
    outdoorPct: Math.round(pOut * 100),
  };
}
