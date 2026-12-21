import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const DIST = path.resolve(process.cwd(), "dist/client");
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".onnx": "application/octet-stream",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".map": "application/json",
};

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const rel = urlPath.split("/").filter((seg) => seg && seg !== "." && seg !== "..").join("/");
  let filePath = path.join(DIST, rel || "index.html");
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    if (urlPath.startsWith("/.well-known/") || urlPath.startsWith("/bridge/") || urlPath.startsWith("/runtime/") || path.extname(urlPath)) {
      res.writeHead(404); res.end("Not Found"); return;
    }
    const sitemapPath = path.join(DIST, "sitemap.xml");
    const validRoutes = new Set(["/", "/en"]);
    if (fs.existsSync(sitemapPath)) {
      const xml = fs.readFileSync(sitemapPath, "utf8");
      for (const m of xml.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)) {
        validRoutes.add((m[1] || "/").replace(/\/+$/, "") || "/");
      }
    }
    const norm = urlPath.replace(/\/+$/, "") || "/";
    res.writeHead(validRoutes.has(norm) ? 200 : 404, { "Content-Type": MIME[".html"] });
    const SHELL_MAP = {
      "/konfigurator": "konfigurator.html",
      "/oferta": "oferta.html",
      "/o-nas": "o-nas.html",
      "/cennik": "cennik.html",
      "/kontakt": "kontakt.html",
      "/galeria": "galeria.html",
      "/en/configurator": "en-configurator.html",
      "/en/offer": "en-offer.html",
      "/en/about-us": "en-about-us.html",
      "/en/pricing": "en-pricing.html",
      "/en/contact": "en-contact.html",
      "/en/gallery": "en-gallery.html",
    };
    const shellName = SHELL_MAP[norm];
    const shellPath = shellName ? path.join(DIST, shellName) : "";
    const htmlFile = shellPath && fs.existsSync(shellPath) ? shellPath : path.join(DIST, "index.html");
    fs.createReadStream(htmlFile).pipe(res);
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("Static preview server listening on http://127.0.0.1:" + PORT);
});
