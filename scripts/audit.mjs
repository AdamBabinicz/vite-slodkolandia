import fs from "node:fs";
import path from "node:path";

const DIST = path.resolve(process.cwd(), "dist/client");
let errors = 0;

function fail(msg) {
  console.error("❌", msg);
  errors++;
}
function ok(msg) {
  console.log("✅", msg);
}

if (!fs.existsSync(DIST)) {
  console.error("Brak dist/client — najpierw uruchom npm run build.");
  process.exit(1);
}

// 1. index.html
const html = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
if (!html.includes('<link rel="ard"') || !html.includes("/.well-known/ard.json")) {
  fail("Brak linku rel=ard w dist/client/index.html");
} else ok("index.html ma link ARD");

if (html.includes("vendor-motion")) {
  fail("vendor-motion nadal obecny w modulepreload index.html");
} else ok("Brak vendor-motion w modulepreload na starcie /");

if (!html.includes('rel="preload" as="image"') && !(html.includes('l.rel="preload"') && html.includes('/img/n/32.avif'))) {
  fail("Brak preload głównego zdjęcia Hero");
} else ok("Preload zdjęcia Hero obecny (warunkowy dla / i /en)");

if (!html.includes('p==="/konfigurator"') || !html.includes('l.rel="modulepreload"')) {
  fail("Brak warunkowego modulepreload dla /konfigurator");
} else ok("Warunkowy modulepreload dla /konfigurator obecny");

// 2. ARD / SEO / Manifest
const ardPath = path.join(DIST, ".well-known/ard.json");
try {
  const ard = JSON.parse(fs.readFileSync(ardPath, "utf8"));
  if (typeof ard.specVersion !== "string" || !Array.isArray(ard.entries)) {
    throw new Error("brak wymaganych pol specVersion lub entries[]");
  }
  if (!ard.name || !ard.url || !Array.isArray(ard.endpoints)) throw new Error("niekompletne pola");
  ok(`.well-known/ard.json poprawny (ARD v${ard.specVersion}, entries: ${ard.entries.length}, endpointy: ${ard.endpoints.length})`);
} catch (e) {
  fail(`.well-known/ard.json błąd: ${e.message}`);
}

const robotsTxt = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
const allowedRobotsDirectives = new Set(["user-agent", "allow", "disallow", "sitemap", "crawl-delay", "host"]);
for (const rawLine of robotsTxt.split(/\r?\n/)) {
  const line = rawLine.trim();
  if (!line || line.startsWith("#")) continue;
  const key = line.split(":", 1)[0].trim().toLowerCase();
  if (!allowedRobotsDirectives.has(key)) {
    fail(`Nieznana dyrektywa w robots.txt: ${line}`);
  }
}

for (const reqFile of ["robots.txt", "sitemap.xml", "llms.txt", ".htaccess", "site.webmanifest"]) {
  const fp = path.join(DIST, reqFile);
  if (!fs.existsSync(fp)) fail(`Brak pliku ${reqFile} w dist/client`);
  else ok(`Obecny ${reqFile}`);
}

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, "site.webmanifest"), "utf8"));
  for (const ic of manifest.icons || []) {
    const iconFile = path.join(DIST, ic.src.replace(/^\//, ""));
    if (!fs.existsSync(iconFile)) fail(`Brak ikony z manifestu: ${ic.src}`);
  }
  ok("Wszystkie ikony z site.webmanifest istnieją");
} catch (e) {
  fail(`Błąd site.webmanifest: ${e.message}`);
}

// 3. Budżet wagowy zasobów
let totalBytes = 0;
let fileCount = 0;
let maxImg = { file: "", bytes: 0 };
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else {
      fileCount++;
      const sz = fs.statSync(full).size;
      if (!full.endsWith(".map")) totalBytes += sz;
      if (/\.(avif|webp|jpe?g|png|gif)$/i.test(entry.name) && sz > maxImg.bytes) {
        maxImg = { file: path.relative(DIST, full), bytes: sz };
      }
      if (/\.gif$/i.test(entry.name)) fail(`Ciężki GIF w dist/client: ${full}`);
    }
  }
}
walk(DIST);
ok(`dist/client bez .map: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB (${fileCount} plików)`);
if (maxImg.bytes > 220 * 1024) fail(`Największy obraz przekracza 220 KiB: ${maxImg.file} (${(maxImg.bytes / 1024).toFixed(1)} KiB)`);
else ok(`Największy obraz w normie: ${maxImg.file} (${(maxImg.bytes / 1024).toFixed(1)} KiB)`);


if (html.includes("@TwojeKontoTwitter")) fail("Placeholder @TwojeKontoTwitter nadal obecny w index.html");
else ok("Brak placeholderów Twitter w index.html");

const htContent = fs.readFileSync(path.join(DIST, ".htaccess"), "utf8");
if (/FilesMatch[^\n]*webmanifest[^\n]*\n[^\n]*immutable/i.test(htContent)) {
  fail("site.webmanifest nadal oznaczony jako immutable w .htaccess");
} else ok(".htaccess poprawnie obsługuje cache site.webmanifest");

const sitemapXml = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
const sitemapCount = (sitemapXml.match(/<loc>/g) || []).length;
if (sitemapCount < 18) fail(`Zbyt mało URL-i w sitemap.xml: ${sitemapCount}`);
else ok(`sitemap.xml zawiera ${sitemapCount} adresów URL`);

// 4. llms.txt Markdown links + spójność katalogu cen
const llmsTxt = fs.readFileSync(path.join(DIST, "llms.txt"), "utf8");
if (!/\[[^\]]+\]\(https?:\/\/[^)]+\)/.test(llmsTxt)) fail("llms.txt nie zawiera linków Markdown [Nazwa](URL)");
else ok("llms.txt zawiera poprawne linki Markdown");

const { pathToFileURL } = await import("node:url");
const attractionsSrc = fs.readFileSync(path.resolve(process.cwd(), "client/src/data/attractions.ts"), "utf8");
const attrPrices = new Set([...attractionsSrc.matchAll(/\b(?:base|price):\s*(\d+)/g)].map((m) => Number(m[1])));
const catalogMod = await import(pathToFileURL(path.join(DIST, "slodkolandia-catalog.js")).href);
const offers = catalogMod.CATALOG_OFFERS || [];
const missingPrices = offers.filter((o) => !attrPrices.has(o.unitPrice));
if (offers.length === 0) fail("slodkolandia-catalog.js nie eksportuje CATALOG_OFFERS");
else if (missingPrices.length > 0) fail("Rozbieżność cen w slodkolandia-catalog.js: " + missingPrices.map((o) => `${o.id}=${o.unitPrice}`).join(", "));
else ok(`Katalog cen spójny (attractions.ts ↔ slodkolandia-catalog.js: ${offers.length} pozycji)`);
// 5. Prawdziwe HTTP 404 i pokrycie tras sitemap.xml w .htaccess
if (!/^\s*ErrorDocument\s+404\s+\/index\.html\s*$/m.test(htContent)) {
  fail("Brak 'ErrorDocument 404 /index.html' w .htaccess");
} else {
  const ruleLine = htContent.split(/\r?\n/).find((l) => l.includes("RewriteRule") && l.includes("/index.html"));
  const m = ruleLine && ruleLine.match(/RewriteRule\s+\^(\S+)\s+\/index\.html/);
  if (!m) {
    fail("Nie znaleziono reguły RewriteRule ... /index.html w .htaccess");
  } else {
    const routeRe = new RegExp("^" + m[1]);
    const locs = [...sitemapXml.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((x) => (x[1] || "/").replace(/^\/+/, ""));
    const uncovered = locs.filter((loc) => loc !== "" && !routeRe.test(loc));
    if (uncovered.length > 0) fail("Trasy z sitemap.xml niepokryte w .htaccess: " + uncovered.join(", "));
    else ok(`Prawdziwe 404 skonfigurowane (.htaccess pokrywa ${locs.length} tras z sitemap.xml)`);
  }
}
// 6. CSP dla podglądu blob: i silnika WebAssembly (ONNX)
if (!/img-src[^;]*\bblob:/.test(htContent)) fail("CSP img-src w .htaccess nie zawiera blob: (zablokuje zdjęcia w konfiguratorze)");
else ok("CSP img-src pozwala na blob:");
if (!/script-src[^;]*'wasm-unsafe-eval'/.test(htContent)) fail("CSP script-src w .htaccess nie zawiera 'wasm-unsafe-eval' (ONNX WASM)");
else ok("CSP script-src pozwala na 'wasm-unsafe-eval'");
const scriptSrcMatch = htContent.match(/script-src ([^;]+);/);
const scriptSrcVal = scriptSrcMatch ? scriptSrcMatch[1] : "";
const shaCount = (scriptSrcVal.match(/'sha256-[A-Za-z0-9+/=]+'/g) || []).length;
if (scriptSrcVal.includes("'unsafe-inline'")) fail("CSP script-src w dist/client/.htaccess nadal zawiera 'unsafe-inline'");
else if (shaCount === 0) fail("CSP script-src w dist/client/.htaccess nie zawiera hashy SHA-256");
else ok(`CSP script-src bez 'unsafe-inline' (hashe SHA-256: ${shaCount})`);
if (/(^|\s)https:(\s|$)/.test(scriptSrcVal)) fail("CSP script-src nadal zawiera wildcard https:");
else ok("CSP script-src bez wildcardu https: (jawny allowlist)");
const allowedOrigins = scriptSrcVal.split(/\s+/).filter((t) => t.startsWith("https://"));
const isAllowedScriptOrigin = (host) =>
  allowedOrigins.some((pat) => {
    const pHost = pat.replace(/^https:\/\//, "").replace(/\/.*$/, "");
    return pHost.startsWith("*.") ? host.endsWith(pHost.slice(1)) : host === pHost;
  });
const htmlToScan = fs.readdirSync(DIST).filter((f) => f.endsWith(".html") && f !== "action-bridge.html");
const blockedExternal = [];
for (const hf of htmlToScan) {
  const hp = path.join(DIST, hf);
  if (!fs.existsSync(hp)) continue;
  const content = fs.readFileSync(hp, "utf8");
  for (const m of content.matchAll(/<script\b[^>]*\bsrc=["'](https:\/\/[^"']+)["']/gi)) {
    const host = new URL(m[1]).hostname;
    if (!isAllowedScriptOrigin(host)) blockedExternal.push(`${hf}: ${host}`);
  }
}
if (blockedExternal.length > 0) fail("Zewnetrzne <script src> spoza CSP allowlist: " + blockedExternal.join(", "));
else ok("Wszystkie zewnetrzne <script src> w dist/client/*.html mieszcza sie w CSP allowlist");
if (!/Permissions-Policy/i.test(htContent)) fail("Brak naglowka Permissions-Policy w .htaccess");
else ok("Naglowek Permissions-Policy obecny w .htaccess");
const strippedIndex = html.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<style\b[\s\S]*?<\/style>/gi, "");
if (/\son[a-z]+\s*=/i.test(strippedIndex)) fail("index.html zawiera inline event handler (np. onload=), ktory zablokuje CSP");
else ok("index.html bez inline event handlerow (on*=)");
// 6b. Wszystkie 12 statycznych shelli PL+EN pod LCP/CLS (inline CSS, min-h-screen, modulepreload, lang, .htaccess)
const STATIC_SHELLS = [
  { route: "/konfigurator", file: "konfigurator.html", chunkPrefix: "/assets/Konfigurator-", lang: "pl", locale: "pl_PL" },
  { route: "/oferta", file: "oferta.html", chunkPrefix: "/assets/Oferta-", lang: "pl", locale: "pl_PL" },
  { route: "/o-nas", file: "o-nas.html", chunkPrefix: "/assets/ONas-", lang: "pl", locale: "pl_PL" },
  { route: "/cennik", file: "cennik.html", chunkPrefix: "/assets/Cennik-", lang: "pl", locale: "pl_PL" },
  { route: "/kontakt", file: "kontakt.html", chunkPrefix: "/assets/Kontakt-", lang: "pl", locale: "pl_PL" },
  { route: "/galeria", file: "galeria.html", chunkPrefix: "/assets/Galeria-", lang: "pl", locale: "pl_PL" },
  { route: "/en/configurator", file: "en-configurator.html", chunkPrefix: "/assets/Konfigurator-", lang: "en", locale: "en_GB" },
  { route: "/en/offer", file: "en-offer.html", chunkPrefix: "/assets/Oferta-", lang: "en", locale: "en_GB" },
  { route: "/en/about-us", file: "en-about-us.html", chunkPrefix: "/assets/ONas-", lang: "en", locale: "en_GB" },
  { route: "/en/pricing", file: "en-pricing.html", chunkPrefix: "/assets/Cennik-", lang: "en", locale: "en_GB" },
  { route: "/en/contact", file: "en-contact.html", chunkPrefix: "/assets/Kontakt-", lang: "en", locale: "en_GB" },
  { route: "/en/gallery", file: "en-gallery.html", chunkPrefix: "/assets/Galeria-", lang: "en", locale: "en_GB" },
];
const noCacheMatch = htContent.match(/<FilesMatch "\^\(([^"]+)\)\$">/);
const noCacheList = noCacheMatch ? noCacheMatch[1] : "";
for (const s of STATIC_SHELLS) {
  const sp = path.join(DIST, s.file);
  if (!fs.existsSync(sp)) { fail(`Brak dist/client/${s.file}`); continue; }
  const sHtml = fs.readFileSync(sp, "utf8");
  const escapedFile = s.file.replace(".", "\\.");
  if (!sHtml.includes('rel="modulepreload"') || !sHtml.includes(s.chunkPrefix)) fail(`${s.file} nie ma natywnego modulepreload dla ${s.chunkPrefix}*.js`);
  else if (sHtml.includes("/img/n/32.avif")) fail(`${s.file} zawiera preload Hero z /`);
  else if (!sHtml.includes("<style>")) fail(`${s.file} nie ma inline <style> (blokujący CSS)`);
  else if (/rel="stylesheet"[^>]*href="\/assets\//.test(sHtml)) fail(`${s.file} nadal zawiera blokujący link CSS z /assets/`);
  else if (!sHtml.includes("min-h-screen")) fail(`${s.file} nie ma min-h-screen (ryzyko CLS stopki)`);
  else if (!sHtml.includes(`<html lang="${s.lang}"`)) fail(`${s.file} ma błędny atrybut lang (oczekiwano ${s.lang})`);
  else if (!sHtml.includes(`property="og:locale" content="${s.locale}"`)) fail(`${s.file} ma błędny og:locale (oczekiwano ${s.locale})`);
  else if (!/<h1[^>]*>[^<]{3,}<\/h1>/.test(sHtml)) fail(`${s.file} nie zawiera niepustego nagłówka <h1>`);
  else if (!htContent.includes(`/${s.file} [L]`)) fail(`Brak reguły RewriteRule dla /${s.file} w .htaccess`);
  else if (!htContent.includes(`!^/${escapedFile}$`)) fail(`Brak wykluczenia ${s.file} z 404 w .htaccess`);
  else if (!noCacheList.includes(escapedFile)) fail(`Brak ${s.file} w regule no-cache <FilesMatch> w .htaccess`);
  else ok(`${s.file} poprawny (lang=${s.lang}, inline CSS, min-h-screen, modulepreload, <h1>, .htaccess)`);
}
// 7. Strażnik modeli AI ONNX (obecność i minimalny rozmiar)
for (const [rel, minBytes] of [
  ["models/layout_model_v2.onnx", 300 * 1024],
  ["models/layout_model_v2.meta.json", 200],
  ["models/scene_classifier.onnx", 5 * 1024 * 1024],
  ["models/scene_classifier.meta.json", 200],
]) {
  const mp = path.join(DIST, rel);
  if (!fs.existsSync(mp)) fail(`Brak pliku modelu w dist/client: ${rel}`);
  else if (fs.statSync(mp).size < minBytes) fail(`Podejrzanie mały plik modelu: ${rel}`);
  else ok(`Model AI OK: ${rel} (${(fs.statSync(mp).size / 1024).toFixed(0)} KiB)`);
}

if (errors > 0) {
  console.error(`\nAudyt zakończony z ${errors} błędami.`);
  process.exit(1);
}
console.log("\n🎉 Audyt dist/client zaliczony w 100%!");
