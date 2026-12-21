import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { plTranslations } from "./client/src/hooks/translationsPl";
import { enTranslations } from "./client/src/hooks/translationsEn";
import { pageSpecificSEOMeta, SLODKOLANDIA_BASE_URL } from "./client/src/config/seoMeta";
import { PAGE_KEYS, getLocalizedPath, type Language, type PageKey } from "./client/src/config/paths";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ShellVariant = "configurator" | "gradientSoft" | "gradientStrong" | "gradientPricing" | "gradientGallery";

interface ShellVariantStyle {
  sectionClass: string;
  innerClass: string;
  showIconPlaceholder: boolean;
  badgeClass?: string;
  h1Class: string;
  pClass: string;
  pillWrapClass?: string;
  pillClass: string;
}

const SHELL_VARIANTS: Record<ShellVariant, ShellVariantStyle> = {
  configurator: {
    sectionClass: "pt-24 pb-16 md:pt-28 md:pb-20 bg-slate-50 dark:bg-slate-950 min-h-screen",
    innerClass: "text-center max-w-3xl mx-auto mb-10",
    showIconPlaceholder: false,
    badgeClass: "inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold mb-3 bg-sky-100 text-sky-900 dark:bg-emerald-950 dark:text-emerald-200",
    h1Class: "text-3xl md:text-5xl font-bold text-slate-900 dark:text-slate-100 mb-3",
    pClass: "text-base md:text-lg text-slate-600 dark:text-slate-300",
    pillClass: "",
  },
  gradientSoft: {
    sectionClass: "py-20 bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-slate-900 dark:to-slate-800",
    innerClass: "text-center",
    showIconPlaceholder: true,
    h1Class: "text-2xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 mb-6",
    pClass: "text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8",
    pillWrapClass: "flex flex-wrap justify-center gap-4",
    pillClass: "inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground",
  },
  gradientStrong: {
    sectionClass: "py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800",
    innerClass: "text-center",
    showIconPlaceholder: true,
    h1Class: "text-2xl md:text-4xl font-bold text-slate-800 dark:text-white mb-6",
    pClass: "text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8",
    pillClass: "inline-flex items-center rounded-full border border-transparent font-semibold text-base md:text-lg px-4 py-2 bg-white/80 dark:bg-card dark:text-card-foreground",
  },
  gradientPricing: {
    sectionClass: "py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800",
    innerClass: "text-center",
    showIconPlaceholder: true,
    h1Class: "text-2xl md:text-4xl font-bold text-slate-800 dark:text-white mb-6",
    pClass: "text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8",
    pillWrapClass: "flex flex-wrap justify-center gap-3 md:gap-4",
    pillClass: "inline-flex items-center rounded-full border border-transparent font-semibold text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2 bg-white/80 dark:bg-card dark:text-card-foreground",
  },
  gradientGallery: {
    sectionClass: "py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800",
    innerClass: "text-center",
    showIconPlaceholder: true,
    h1Class: "text-4xl md:text-5xl font-bold text-slate-800 dark:text-white mb-6",
    pClass: "text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8",
    pillClass: "inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-white/80 dark:bg-card dark:text-card-foreground",
  },
};

interface ShellSpec {
  pageKey: PageKey;
  chunkName: string;
  variant: ShellVariant;
  badgeKey?: string;
  h1Key: string;
  pKey: string;
  pillKeys: string[];
  outFiles: Record<Language, string>;
}

const SHELL_SPECS: ShellSpec[] = [
  {
    pageKey: PAGE_KEYS.CONFIGURATOR,
    chunkName: "Konfigurator",
    variant: "configurator",
    badgeKey: "configurator.header.badge",
    h1Key: "configurator.header.title",
    pKey: "configurator.header.subtitle",
    pillKeys: [],
    outFiles: { pl: "konfigurator.html", en: "en-configurator.html" },
  },
  {
    pageKey: PAGE_KEYS.OFFER,
    chunkName: "Oferta",
    variant: "gradientStrong",
    h1Key: "offerPage.heroTitle",
    pKey: "offerPage.heroDescription",
    pillKeys: ["offerPage.badgeLocation"],
    outFiles: { pl: "oferta.html", en: "en-offer.html" },
  },
  {
    pageKey: PAGE_KEYS.ABOUT,
    chunkName: "ONas",
    variant: "gradientSoft",
    h1Key: "aboutUsPage.heroTitle",
    pKey: "aboutUsPage.heroDescription",
    pillKeys: ["aboutUsPage.badgeFounded"],
    outFiles: { pl: "o-nas.html", en: "en-about-us.html" },
  },
  {
    pageKey: PAGE_KEYS.PRICING,
    chunkName: "Cennik",
    variant: "gradientPricing",
    h1Key: "pricingPage.heroTitle",
    pKey: "pricingPage.heroDescription",
    pillKeys: [
      "pricingPage.badgeTransportFree15km",
      "pricingPage.badgeSetupIncluded",
      "pricingPage.badgeInsuranceOC",
    ],
    outFiles: { pl: "cennik.html", en: "en-pricing.html" },
  },
  {
    pageKey: PAGE_KEYS.CONTACT,
    chunkName: "Kontakt",
    variant: "gradientSoft",
    h1Key: "contactPage.heroTitle",
    pKey: "contactPage.heroDescription",
    pillKeys: [
      "contactPage.badgeQuickResponse",
      "contactPage.badgeFreeConsultation",
      "contactPage.badgeIndividualQuotes",
    ],
    outFiles: { pl: "kontakt.html", en: "en-contact.html" },
  },
  {
    pageKey: PAGE_KEYS.GALLERY,
    chunkName: "Galeria",
    variant: "gradientGallery",
    h1Key: "galleryPage.heroTitle",
    pKey: "galleryPage.heroDescription",
    pillKeys: ["galleryPage.badgeEventsDone"],
    outFiles: { pl: "galeria.html", en: "en-gallery.html" },
  },
];

const SHELL_DICTS: Record<Language, Record<string, string>> = {
  pl: plTranslations,
  en: enTranslations,
};

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const escapeAttr = (value: string): string =>
  escapeHtml(value).replace(/"/g, "&quot;");

const fixShellOrphans = (html: string): string =>
  html.replace(/>([^<]+)</g, (_, text: string) =>
    ">" +
    text
      .replace(/(^|[\s(\["„])([aiouwzAIOUWZ]) +/g, "$1$2\u00A0")
      .replace(/(^|[\s(\["„])([aiouwzAIOUWZ]) +/g, "$1$2\u00A0") +
    "<"
  );

const requireText = (dict: Record<string, string>, key: string, lang: Language): string => {
  const val = dict[key];
  if (!val) throw new Error(`[static-shells] Brak klucza "${key}" dla języka "${lang}"`);
  return val;
};

const renderShellBody = (spec: ShellSpec, lang: Language): string => {
  const v = SHELL_VARIANTS[spec.variant];
  const dict = SHELL_DICTS[lang];
  const iconHtml = v.showIconPlaceholder
    ? '<div class="flex justify-center mb-6"><div class="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full"></div></div>'
    : "";
  const badgeHtml =
    spec.badgeKey && v.badgeClass
      ? `<div class="${v.badgeClass}">${escapeHtml(requireText(dict, spec.badgeKey, lang))}</div>`
      : "";
  const h1Html = `<h1 class="${v.h1Class}">${escapeHtml(requireText(dict, spec.h1Key, lang))}</h1>`;
  const pHtml = `<p class="${v.pClass}">${escapeHtml(requireText(dict, spec.pKey, lang))}</p>`;

  let pillsHtml = "";
  if (spec.pillKeys.length > 0) {
    const items = spec.pillKeys
      .map((k) => `<div class="${v.pillClass}">${escapeHtml(requireText(dict, k, lang))}</div>`)
      .join("");
    pillsHtml = spec.pillKeys.length > 1 && v.pillWrapClass
      ? `<div class="${v.pillWrapClass}">${items}</div>`
      : items;
  }

  const wrapClass = spec.variant === "configurator" ? "" : '<div class="pt-16 min-h-screen">';
  const wrapClose = spec.variant === "configurator" ? "" : "</div>";
  const body = `<div id="root"><div class="min-h-screen flex flex-col"><main class="flex-1">${wrapClass}<section class="${v.sectionClass}"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="${v.innerClass}">${iconHtml}${badgeHtml}${h1Html}${pHtml}${pillsHtml}</div></div></section>${wrapClose}</main></div></div>`;
  return lang === "pl" ? fixShellOrphans(body) : body;
};

const preloadConfiguratorChunk = (): Plugin => {
  const generated = new Map<string, string>();
  return {
    name: "preload-configurator-chunk",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const cssAsset = Object.values(ctx.bundle).find(
          (item) => item.type === "asset" && item.fileName.endsWith(".css") && html.includes(item.fileName)
        );
        const cssText =
          cssAsset && cssAsset.type === "asset"
            ? typeof cssAsset.source === "string"
              ? cssAsset.source
              : Buffer.from(cssAsset.source).toString("utf8")
            : null;
        const cssRe =
          cssAsset && cssAsset.type === "asset"
            ? new RegExp(
                `<link\\s+rel="stylesheet"[^>]*href="/${cssAsset.fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`
              )
            : null;

        let cfgTargets: string[] = [];
        for (const spec of SHELL_SPECS) {
          const chunk = Object.values(ctx.bundle).find(
            (item) => item.type === "chunk" && item.name === spec.chunkName
          );
          if (!chunk || chunk.type !== "chunk") {
            throw new Error(`[static-shells] Nie znaleziono chunku "${spec.chunkName}"`);
          }
          const targets = [
            chunk.fileName,
            ...chunk.imports.filter(
              (f) => !f.includes("vendor-motion") && !html.includes(f)
            ),
          ].map((f) => `/${f}`);
          if (spec.pageKey === PAGE_KEYS.CONFIGURATOR) cfgTargets = targets;

          const nativePreloads = targets
            .map((h) => `<link rel="modulepreload" crossorigin href="${h}" />`)
            .join("\n    ");

          for (const lang of ["pl", "en"] as const) {
            const seo = pageSpecificSEOMeta[spec.pageKey]?.[lang];
            if (!seo) {
              throw new Error(`[static-shells] Brak metadanych SEO dla ${spec.pageKey} (${lang})`);
            }
            const url = `${SLODKOLANDIA_BASE_URL}${getLocalizedPath(spec.pageKey, lang)}`;
            const titleText = escapeHtml(seo.title);
            const titleAttr = escapeAttr(seo.title);
            const descAttr = escapeAttr(seo.description);
            const ogLocale = lang === "en" ? "en_GB" : "pl_PL";

            let shellHtml = html
              .replace(/<script>\(function\(\)\{var p=location\.pathname;var h=p==="\/"[\s\S]*?\}\)\(\);<\/script>\s*/, "")
              .replace(/<html\s+lang="[^"]*"/, `<html lang="${lang}"`)
              .replace(/<title>[\s\S]*?<\/title>/, `<title>${titleText}</title>`)
              .replace(
                /<meta\s+(?:data-rh="true"\s+)?name="description"[\s\S]*?\/>/,
                `<meta data-rh="true" name="description" content="${descAttr}" />`
              )
              .replace(
                /<meta\s+property="og:url"[\s\S]*?\/>/,
                `<meta property="og:url" content="${escapeAttr(url)}" />`
              )
              .replace(
                /<meta\s+property="og:title"[\s\S]*?\/>/,
                `<meta property="og:title" content="${titleAttr}" />`
              )
              .replace(
                /<meta\s+property="og:description"[\s\S]*?\/>/,
                `<meta property="og:description" content="${descAttr}" />`
              )
              .replace(
                /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/>/,
                `<meta property="og:locale" content="${ogLocale}" />`
              )
              .replace(
                /<meta\s+name="twitter:title"[\s\S]*?\/>/,
                `<meta name="twitter:title" content="${titleAttr}" />`
              )
              .replace(
                /<meta\s+name="twitter:description"[\s\S]*?\/>/,
                `<meta name="twitter:description" content="${descAttr}" />`
              )
              .replace(
                /<link\s+data-rh="true"[\s\S]*?rel="canonical"[\s\S]*?\/>/,
                `<link data-rh="true" href="${escapeAttr(url)}" rel="canonical" />`
              )
              .replace("</head>", `    ${nativePreloads}\n  </head>`)
              .replace('<div id="root"></div>', () => renderShellBody(spec, lang));

            if (cssRe && cssText !== null) {
              shellHtml = shellHtml.replace(cssRe, () => `<style>${cssText}</style>`);
            }
            generated.set(spec.outFiles[lang], shellHtml);
          }
        }

        const cfgPl = getLocalizedPath(PAGE_KEYS.CONFIGURATOR, "pl");
        const cfgEn = getLocalizedPath(PAGE_KEYS.CONFIGURATOR, "en");
        const snippet = `<script>(function(){var p=location.pathname;if(p===${JSON.stringify(cfgPl)}||p===${JSON.stringify(cfgPl + "/")}||p===${JSON.stringify(cfgEn)}||p===${JSON.stringify(cfgEn + "/")}){${JSON.stringify(cfgTargets)}.forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.href=h;document.head.appendChild(l);});}})();</script>`;
        return html.replace("</head>", `    ${snippet}\n  </head>`);
      },
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, "dist/client");
      const htmlFiles: string[] = ["index.html"];
      generated.forEach((content, outFile) => {
        fs.writeFileSync(path.join(distDir, outFile), content, "utf8");
        htmlFiles.push(outFile);
      });

      const hashes = new Set<string>();
      const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
      const jsTypes = new Set(["", "text/javascript", "application/javascript", "module"]);
      htmlFiles.forEach((file) => {
        const doc = fs.readFileSync(path.join(distDir, file), "utf8");
        let match: RegExpExecArray | null;
        scriptRe.lastIndex = 0;
        while ((match = scriptRe.exec(doc)) !== null) {
          const attrs = match[1] || "";
          if (/\bsrc\s*=/i.test(attrs)) continue;
          const typeMatch = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs);
          const typeVal = typeMatch ? typeMatch[1].toLowerCase() : "";
          if (!jsTypes.has(typeVal)) continue;
          const normalized = (match[2] || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
          const digest = crypto.createHash("sha256").update(normalized, "utf8").digest("base64");
          hashes.add(`'sha256-${digest}'`);
        }
      });

      if (hashes.size === 0) {
        throw new Error("[csp-hashes] Nie znaleziono zadnych inline <script> w dist/client/*.html");
      }
      const htDistPath = path.join(distDir, ".htaccess");
      const htDist = fs.readFileSync(htDistPath, "utf8");
      const oldScriptSrc = "script-src 'self' https: 'unsafe-inline' 'wasm-unsafe-eval';";
      if (!htDist.includes(oldScriptSrc)) {
        throw new Error("[csp-hashes] Brak oczekiwanej dyrektywy script-src w dist/client/.htaccess");
      }
      const hashList = Array.from(hashes).join(" ");
      const updatedHt = htDist.replace(
        oldScriptSrc,
        `script-src 'self' https: ${hashList} 'wasm-unsafe-eval';`
      );
      fs.writeFileSync(htDistPath, updatedHt, "utf8");
    },
  };
};
const stripUnusedOrtWasm = (): Plugin => ({
  name: "strip-unused-ort-wasm",
  generateBundle(_options, bundle) {
    for (const fileName of Object.keys(bundle)) {
      if (fileName.includes("ort-wasm") && fileName.endsWith(".wasm")) {
        delete bundle[fileName];
      }
    }
  },
});

export default defineConfig({
  root: "client",
  plugins: [react(), preloadConfiguratorChunk(), stripUnusedOrtWasm()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "client/src"),
    },
  },
  build: {
    outDir: path.resolve(__dirname, "dist/client"),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("framer-motion")) return "vendor-motion";
          if (id.includes("lucide-react") || id.includes("react-icons")) return "vendor-icons";
          if (id.includes("@radix-ui")) return "vendor-radix";
          if (
            id.includes("/react/") || id.includes("\\react\\") ||
            id.includes("/react-dom/") || id.includes("\\react-dom\\") ||
            id.includes("/scheduler/") || id.includes("\\scheduler\\") ||
            id.includes("wouter") || id.includes("react-helmet-async")
          ) {
            return "vendor-react";
          }
        },
      },
    },
  },
});