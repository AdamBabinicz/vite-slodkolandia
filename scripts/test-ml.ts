import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getResolvedConfiguratorItems } from "@/data/configuratorAssets";
import { ruleBasedLayoutAdvisor } from "@/lib/layoutAdvisor";

const items = getResolvedConfiguratorItems();
const byId = new Map(items.map((it) => [it.offerId, it]));

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✅ ${name}`);
}

function assertValidCoords(result: ReturnType<typeof ruleBasedLayoutAdvisor.plan>, label: string) {
  for (const p of result.placed) {
    assert.ok(Number.isFinite(p.xNorm) && p.xNorm >= 0 && p.xNorm <= 1, `${label}: xNorm out of range (${p.xNorm})`);
    assert.ok(Number.isFinite(p.yNorm) && p.yNorm >= 0 && p.yNorm <= 1, `${label}: yNorm out of range (${p.yNorm})`);
    assert.ok(p.widthM > 0 && p.depthM > 0, `${label}: invalid dimensions for ${p.offerId}`);
  }
}

// 1. Katalog, addony i brak martwego cutoutSrc
check("Katalog zawiera ogrzewanie i obrus jako addon (placedOnCanvas=false)", () => {
  const heater = byId.get("stoly-krzesla-obrusy-item-5");
  const cloth = byId.get("stoly-krzesla-obrusy-item-2");
  assert.ok(heater, "Brak stoly-krzesla-obrusy-item-5");
  assert.ok(cloth, "Brak stoly-krzesla-obrusy-item-2");
  assert.equal(heater.category, "addon");
  assert.equal(heater.placedOnCanvas, false);
  assert.equal(cloth.category, "addon");
  assert.equal(cloth.placedOnCanvas, false);
  for (const it of items) {
    assert.equal("cutoutSrc" in it, false, `Martwe cutoutSrc w ${it.offerId}`);
  }
});

// 2. Pusty wybor
check("Pusty wybór zwraca 0 elementów", () => {
  const res = ruleBasedLayoutAdvisor.plan(items, {}, { widthM: 12, depthM: 10 });
  assert.equal(res.placed.length, 0);
  assert.equal(res.advisorMode, "rules");
});

// 3. Pojedynczy przedmiot + wykluczenie addonow
check("Addony (ogrzewanie, obrus) nie trafiają na canvas", () => {
  const res = ruleBasedLayoutAdvisor.plan(
    items,
    { "popcorn": 1, "stoly-krzesla-obrusy-item-5": 2, "stoly-krzesla-obrusy-item-2": 4 },
    { widthM: 10, depthM: 8 }
  );
  assert.equal(res.placed.length, 1);
  assert.equal(res.placed[0].offerId, "popcorn");
  assertValidCoords(res, "single+addons");
});

// 4. Wąska i długa działka 5x25 m
check("Wąska działka 5×25 m daje poprawne współrzędne", () => {
  const res = ruleBasedLayoutAdvisor.plan(
    items,
    { "wata-cukrowa": 1, "popcorn": 1, "stoly-krzesla-obrusy-item-0": 2, "stoly-krzesla-obrusy-item-1": 4 },
    { widthM: 5, depthM: 25 }
  );
  assert.ok(res.placed.length > 0);
  assertValidCoords(res, "narrow-5x25");
});

// 5. Ostrzeżenie TABLES_WITHOUT_TENT
check("Stoły bez namiotu zgłaszają TABLES_WITHOUT_TENT", () => {
  const res = ruleBasedLayoutAdvisor.plan(
    items,
    { "stoly-krzesla-obrusy-item-0": 2 },
    { widthM: 10, depthM: 8 }
  );
  assert.ok(res.warnings.some((w) => w.code === "TABLES_WITHOUT_TENT"));
});

// 6. Ostrzeżenie INDOOR_ITEM_WITH_OUTDOOR
check("Fontanna czekoladowa + dmuchaniec zgłaszają INDOOR_ITEM_WITH_OUTDOOR", () => {
  const res = ruleBasedLayoutAdvisor.plan(
    items,
    { "fontanna-czekoladowa": 1, "dmuchane-atrakcje": 1 },
    { widthM: 15, depthM: 12 }
  );
  assert.ok(res.warnings.some((w) => w.code === "INDOOR_ITEM_WITH_OUTDOOR"));
  assert.equal(res.sceneType, "mixed");
  assertValidCoords(res, "mixed-indoor-outdoor");
});

// 7. Ponad 16 slotów (przypadek fallbacku ONNX -> reguły)
check("Duży zestaw (>16 elementów) ma poprawne współrzędne", () => {
  const qty: Record<string, number> = {
    // Bez namiotu stoły trafiają na canvas jako osobne sloty (maxQty: 20)
    "stoly-krzesla-obrusy-item-0": 18,
    "dmuchane-atrakcje": 1,
    "wata-cukrowa": 1,
    "popcorn": 1,
    "stoly-krzesla-obrusy-item-5": 2,
  };
  const res = ruleBasedLayoutAdvisor.plan(items, qty, { widthM: 24, depthM: 18 });
  assert.ok(res.placed.length > 16, `Oczekiwano >16 elementów, było ${res.placed.length}`);
  assertValidCoords(res, "over-16");
});

// 8. Deterministyczność
check("ruleBasedLayoutAdvisor jest deterministyczny", () => {
  const qty = {
    "namioty-imprezowe": 1,
    "stoly-krzesla-obrusy-item-0": 2,
    "stoly-krzesla-obrusy-item-1": 4,
    "wata-cukrowa": 1,
  };
  const a = ruleBasedLayoutAdvisor.plan(items, qty, { widthM: 16, depthM: 12 });
  const b = ruleBasedLayoutAdvisor.plan(items, qty, { widthM: 16, depthM: 12 });
  assert.deepEqual(a, b);
});

// 9. Kontrakt layout_model_v2.meta.json ↔ onnxLayoutAdvisor.ts
check("Kontrakt layout_model_v2.meta.json zgadza się z onnxLayoutAdvisor.ts", () => {
  const metaPath = path.resolve(process.cwd(), "client/public/models/layout_model_v2.meta.json");
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const onnxSrc = fs.readFileSync(path.resolve(process.cwd(), "client/src/lib/onnxLayoutAdvisor.ts"), "utf8");
  assert.equal(meta.maxSlots, 16);
  assert.equal(meta.slotFeatDim, 30);
  assert.equal(meta.maxTerrainM, 120);
  assert.ok(onnxSrc.includes(`const MAX_SLOTS = ${meta.maxSlots};`));
  assert.ok(onnxSrc.includes(`const SLOT_FEAT_DIM = ${meta.slotFeatDim};`));
  assert.ok(onnxSrc.includes(`const MAX_TERRAIN_M = ${meta.maxTerrainM}.0;`));
  assert.deepEqual(Object.keys(meta.categories), ["tent", "inflatable", "furniture", "food"]);
  assert.deepEqual(Object.keys(meta.scenes), ["outdoor", "indoor", "mixed"]);
  assert.deepEqual(Object.keys(meta.styles), ["family", "compact", "throughput"]);
});

// 10. Kontrakt scene_classifier.meta.json ↔ sceneClassifier.ts
check("Kontrakt scene_classifier.meta.json zgadza się z sceneClassifier.ts", () => {
  const metaPath = path.resolve(process.cwd(), "client/public/models/scene_classifier.meta.json");
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const scSrc = fs.readFileSync(path.resolve(process.cwd(), "client/src/lib/sceneClassifier.ts"), "utf8");
  assert.equal(meta.inputName, "image");
  assert.equal(meta.inputSize, 224);
  assert.deepEqual(meta.ioOrder, ["indoor", "outdoor"]);
  assert.ok(scSrc.includes(`const INPUT_SIZE = ${meta.inputSize};`));
  assert.ok(scSrc.includes(`session.run({ ${meta.inputName}: tensor })`));
  assert.deepEqual(meta.mean, [0.485, 0.456, 0.406]);
  assert.deepEqual(meta.std, [0.229, 0.224, 0.225]);
});

console.log(`\n🎉 Testy ML zaliczone: ${passed}/${passed}`);