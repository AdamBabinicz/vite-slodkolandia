import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const KONFIGURATOR_SHELL = `<div id="root"><div class="min-h-screen flex flex-col"><main class="flex-1"><section class="pt-24 pb-16 md:pt-28 md:pb-20 bg-slate-50 dark:bg-slate-950 min-h-screen"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center max-w-3xl mx-auto mb-10"><div class="inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold mb-3 bg-sky-100 text-sky-900 dark:bg-emerald-950 dark:text-emerald-200">Konfigurator Eventowy</div><h1 class="text-3xl md:text-5xl font-bold text-slate-900 dark:text-slate-100 mb-3">Zaplanuj Imprezę na Swoim Terenie</h1><p class="text-base md:text-lg text-slate-600 dark:text-slate-300">Wybierz sprzęt, podaj wymiary terenu (zdjęcie orientacyjne — opcjonalne) i odbierz plan sytuacyjny 2D w skali 1:1 oraz gotową wycenę.</p></div></div></section></main></div></div>`;

const OFERTA_SHELL = `<div id="root"><div class="min-h-screen flex flex-col"><main class="flex-1"><div class="pt-16 min-h-screen"><section class="py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center"><h1 class="text-2xl md:text-4xl font-bold text-slate-800 dark:text-white mb-6">Nasza Oferta Atrakcji Eventowych</h1><p class="text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Odkryj pełną gamę profesjonalnych atrakcji i usług eventowych. Od namiotów imprezowych po kompleksową obsługę wydarzeń.</p><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-base md:text-lg px-4 py-2 bg-white/80 dark:bg-card dark:text-card-foreground">Namioty do 30 km • atrakcje do 100 km</div></div></div></section></div></main></div></div>`;

const ONAS_SHELL = `<div id="root"><div class="min-h-screen flex flex-col"><main class="flex-1"><div class="pt-16 min-h-screen"><section class="py-20 bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-slate-900 dark:to-slate-800"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center"><div class="flex justify-center mb-6"><div class="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full"></div></div><h1 class="text-2xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 mb-6">O Naszej Firmie</h1><p class="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Jesteśmy firmą z pasją do tworzenia niezapomnianych chwil. Specjalizujemy się w wynajmie atrakcji eventowych, które sprawiają, że każda impreza staje się wyjątkowa.</p><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">Namioty do 30 km • atrakcje do 100 km</div></div></div></section></div></main></div></div>`;

const CENNIK_SHELL = `<div id="root"><div class="min-h-screen flex flex-col"><main class="flex-1"><div class="pt-16 min-h-screen"><section class="py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center"><div class="flex justify-center mb-6"><div class="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full"></div></div><h1 class="text-2xl md:text-4xl font-bold text-slate-800 dark:text-white mb-6">Cennik Naszych Usług</h1><p class="text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Przejrzyste stawki i indywidualne wyceny. Bezpłatny dowóz do 30 km od Radomia — namioty i meble do 30 km, a dmuchańce, watę, popcorn i fontannę do 100 km.</p><div class="flex flex-wrap justify-center gap-3 md:gap-4"><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2 bg-white/80 dark:bg-card dark:text-card-foreground">\u{1F69A} Darmowy transport do 30 km</div><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2 bg-white/80 dark:bg-card dark:text-card-foreground">\u{1F6E0}\uFE0F Montaż i demontaż w cenie</div><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2 bg-white/80 dark:bg-card dark:text-card-foreground">\u{1F6E1}\uFE0F Ubezpieczenie OC</div></div></div></div></section></div></main></div></div>`;

const KONTAKT_SHELL = `<div id="root"><div class="min-h-screen flex flex-col"><main class="flex-1"><div class="pt-16 min-h-screen"><section class="py-20 bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-slate-900 dark:to-slate-800"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center"><div class="flex justify-center mb-6"><div class="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full"></div></div><h1 class="text-2xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 mb-6">Skontaktuj się z Nami</h1><p class="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Zorganizujmy razem Twoją niezapomnianą imprezę! Skontaktuj się z nami już dziś i sprawdź dostępność na Twój termin.</p><div class="flex flex-wrap justify-center gap-4"><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">\u26A1 Szybka odpowiedź</div><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">\u{1F4AC} Darmowa konsultacja</div><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">\u{1F4CB} Indywidualne wyceny</div></div></div></div></section></div></main></div></div>`;

const GALERIA_SHELL = `<div id="root"><div class="min-h-screen flex flex-col"><main class="flex-1"><div class="pt-16 min-h-screen"><section class="py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center"><div class="flex justify-center mb-6"><div class="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full"></div></div><h1 class="text-4xl md:text-5xl font-bold text-slate-800 dark:text-white mb-6">Zobacz Nasze Atrakcje w Akcji!</h1><p class="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Galeria zdjęć z naszych realizacji eventowych. Odkryj, jak wyglądają nasze atrakcje na prawdziwych imprezach i eventach w Radomiu i okolicach.</p><div class="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-white/80 dark:bg-card dark:text-card-foreground">Ponad 500 zrealizowanych eventów</div></div></div></section></div></main></div></div>`;

const fixShellOrphans = (html: string): string =>
  html.replace(/>([^<]+)</g, (_, text: string) =>
    ">" +
    text
      .replace(/(^|[\s(\["„])([aiouwzAIOUWZ]) +/g, "$1$2\u00A0")
      .replace(/(^|[\s(\["„])([aiouwzAIOUWZ]) +/g, "$1$2\u00A0") +
    "<"
  );

const preloadConfiguratorChunk = (): Plugin => {
  let configuratorHtml: string | null = null;
  let ofertaHtml: string | null = null;
  let onasHtml: string | null = null;
  let cennikHtml: string | null = null;
  let kontaktHtml: string | null = null;
  let galeriaHtml: string | null = null;
  return {
    name: "preload-configurator-chunk",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const chunk = Object.values(ctx.bundle).find(
          (item) => item.type === "chunk" && item.name === "Konfigurator"
        );
        if (!chunk || chunk.type !== "chunk") return html;
        const targets = [
          chunk.fileName,
          ...chunk.imports.filter(
            (f) => !f.includes("vendor-motion") && !html.includes(f)
          ),
        ].map((f) => `/${f}`);

        const nativePreloads = targets
          .map((h) => `<link rel="modulepreload" crossorigin href="${h}" />`)
          .join("\n    ");
        const cfgTitle = "Konfigurator Eventowy - SŁODKOLANDIA wita:";
        const cfgDesc =
          "Wybierz sprzęt, podaj wymiary terenu (zdjęcie orientacyjne — opcjonalne) i odbierz plan sytuacyjny 2D w skali 1:1 oraz gotową wycenę.";
        const cfgUrl = "https://www.slodkolandia.cba.pl/konfigurator";

        configuratorHtml = html
          .replace(
            /<script>\(function\(\)\{var p=location\.pathname;var h=p==="\/"[\s\S]*?\}\)\(\);<\/script>\s*/,
            ""
          )
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${cfgTitle}</title>`)
          .replace(
            /<meta\s+name="description"[\s\S]*?\/>/,
            `<meta name="description" content="${cfgDesc}" />`
          )
          .replace(
            /<meta\s+property="og:url"[\s\S]*?\/>/,
            `<meta property="og:url" content="${cfgUrl}" />`
          )
          .replace(
            /<meta\s+property="og:title"[\s\S]*?\/>/,
            `<meta property="og:title" content="${cfgTitle}" />`
          )
          .replace(
            /<meta\s+property="og:description"[\s\S]*?\/>/,
            `<meta property="og:description" content="${cfgDesc}" />`
          )
          .replace(
            /<meta\s+name="twitter:title"[\s\S]*?\/>/,
            `<meta name="twitter:title" content="${cfgTitle}" />`
          )
          .replace(
            /<meta\s+name="twitter:description"[\s\S]*?\/>/,
            `<meta name="twitter:description" content="${cfgDesc}" />`
          )
          .replace(
            /<link\s+data-rh="true"[\s\S]*?rel="canonical"[\s\S]*?\/>/,
            `<link data-rh="true" href="${cfgUrl}" rel="canonical" />`
          )
          .replace("</head>", `    ${nativePreloads}\n  </head>`)
          .replace('<div id="root"></div>', fixShellOrphans(KONFIGURATOR_SHELL));
        const cssAsset = Object.values(ctx.bundle).find(
          (item) => item.type === "asset" && item.fileName.endsWith(".css") && html.includes(item.fileName)
        );
        if (cssAsset && cssAsset.type === "asset") {
          const escaped = cssAsset.fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const cssRe = new RegExp(`<link\\s+rel="stylesheet"[^>]*href="/${escaped}"[^>]*>`);
          const cssText = typeof cssAsset.source === "string" ? cssAsset.source : Buffer.from(cssAsset.source).toString("utf8");
          configuratorHtml = configuratorHtml.replace(cssRe, () => `<style>${cssText}</style>`);
        }

                const ofertaChunk = Object.values(ctx.bundle).find(
          (item) => item.type === "chunk" && item.name === "Oferta"
        );
        if (ofertaChunk && ofertaChunk.type === "chunk") {
          const ofertaTargets = [
            ofertaChunk.fileName,
            ...ofertaChunk.imports.filter(
              (f) => !f.includes("vendor-motion") && !html.includes(f)
            ),
          ].map((f) => `/${f}`);
          const ofertaPreloads = ofertaTargets
            .map((h) => `<link rel="modulepreload" crossorigin href="${h}" />`)
            .join("\n    ");
          const ofTitle = "Oferta Atrakcji Imprezowych - SŁODKOLANDIA wita: | Radom";
          const ofDesc = "Poznaj naszą ofertę wynajmu namiotów, dmuchańców, urządzeń gastronomicznych i więcej. Idealne na każdą imprezę w Radomiu.";
          const ofUrl = "https://www.slodkolandia.cba.pl/oferta";
          ofertaHtml = html
            .replace(/<script>\(function\(\)\{var p=location\.pathname;var h=p==="\/"[\s\S]*?\}\)\(\);<\/script>\s*/, "")
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${ofTitle}</title>`)
            .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${ofDesc}" />`)
            .replace(/<meta\s+property="og:url"[\s\S]*?\/>/, `<meta property="og:url" content="${ofUrl}" />`)
            .replace(/<meta\s+property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${ofTitle}" />`)
            .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${ofDesc}" />`)
            .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/, `<meta name="twitter:title" content="${ofTitle}" />`)
            .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${ofDesc}" />`)
            .replace(/<link\s+data-rh="true"[\s\S]*?rel="canonical"[\s\S]*?\/>/, `<link data-rh="true" href="${ofUrl}" rel="canonical" />`)
            .replace("</head>", `    ${ofertaPreloads}\n  </head>`)
            .replace('<div id="root"></div>', fixShellOrphans(OFERTA_SHELL));
          if (cssAsset && cssAsset.type === "asset") {
            const escaped = cssAsset.fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const cssRe = new RegExp(`<link\\s+rel="stylesheet"[^>]*href="/${escaped}"[^>]*>`);
            const cssText = typeof cssAsset.source === "string" ? cssAsset.source : Buffer.from(cssAsset.source).toString("utf8");
            ofertaHtml = ofertaHtml.replace(cssRe, () => `<style>${cssText}</style>`);
          }
        }

                const onasChunk = Object.values(ctx.bundle).find(
          (item) => item.type === "chunk" && item.name === "ONas"
        );
        if (onasChunk && onasChunk.type === "chunk") {
          const onasTargets = [
            onasChunk.fileName,
            ...onasChunk.imports.filter(
              (f) => !f.includes("vendor-motion") && !html.includes(f)
            ),
          ].map((f) => `/${f}`);
          const onasPreloads = onasTargets
            .map((h) => `<link rel="modulepreload" crossorigin href="${h}" />`)
            .join("\n    ");
          const onTitle = "O Nas - SŁODKOLANDIA wita: | Pasja do Eventów w Radomiu";
          const onDesc = "Dowiedz się więcej o firmie SŁODKOLANDIA wita:, naszej misji i doświadczeniu w organizacji niezapomnianych imprez w Radomiu oraz innych miejscowościach.";
          const onUrl = "https://www.slodkolandia.cba.pl/o-nas";
          onasHtml = html
            .replace(/<script>\(function\(\)\{var p=location\.pathname;var h=p==="\/"[\s\S]*?\}\)\(\);<\/script>\s*/, "")
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${onTitle}</title>`)
            .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${onDesc}" />`)
            .replace(/<meta\s+property="og:url"[\s\S]*?\/>/, `<meta property="og:url" content="${onUrl}" />`)
            .replace(/<meta\s+property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${onTitle}" />`)
            .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${onDesc}" />`)
            .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/, `<meta name="twitter:title" content="${onTitle}" />`)
            .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${onDesc}" />`)
            .replace(/<link\s+data-rh="true"[\s\S]*?rel="canonical"[\s\S]*?\/>/, `<link data-rh="true" href="${onUrl}" rel="canonical" />`)
            .replace("</head>", `    ${onasPreloads}\n  </head>`)
            .replace('<div id="root"></div>', fixShellOrphans(ONAS_SHELL));
          if (cssAsset && cssAsset.type === "asset") {
            const escaped = cssAsset.fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const cssRe = new RegExp(`<link\\s+rel="stylesheet"[^>]*href="/${escaped}"[^>]*>`);
            const cssText = typeof cssAsset.source === "string" ? cssAsset.source : Buffer.from(cssAsset.source).toString("utf8");
            onasHtml = onasHtml.replace(cssRe, () => `<style>${cssText}</style>`);
          }
        }

                const cennikChunk = Object.values(ctx.bundle).find(
          (item) => item.type === "chunk" && item.name === "Cennik"
        );
        if (cennikChunk && cennikChunk.type === "chunk") {
          const cennikTargets = [
            cennikChunk.fileName,
            ...cennikChunk.imports.filter(
              (f) => !f.includes("vendor-motion") && !html.includes(f)
            ),
          ].map((f) => `/${f}`);
          const cennikPreloads = cennikTargets
            .map((h) => `<link rel="modulepreload" crossorigin href="${h}" />`)
            .join("\n    ");
          const ceTitle = "Cennik Usług - SŁODKOLANDIA wita: Atrakcje Imprezowe | Radom";
          const ceDesc = "Sprawdź nasz cennik wynajmu namiotów, dmuchańców i innych atrakcji. Konkurencyjne ceny w Radomiu.";
          const ceUrl = "https://www.slodkolandia.cba.pl/cennik";
          cennikHtml = html
            .replace(/<script>\(function\(\)\{var p=location\.pathname;var h=p==="\/"[\s\S]*?\}\)\(\);<\/script>\s*/, "")
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${ceTitle}</title>`)
            .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${ceDesc}" />`)
            .replace(/<meta\s+property="og:url"[\s\S]*?\/>/, `<meta property="og:url" content="${ceUrl}" />`)
            .replace(/<meta\s+property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${ceTitle}" />`)
            .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${ceDesc}" />`)
            .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/, `<meta name="twitter:title" content="${ceTitle}" />`)
            .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${ceDesc}" />`)
            .replace(/<link\s+data-rh="true"[\s\S]*?rel="canonical"[\s\S]*?\/>/, `<link data-rh="true" href="${ceUrl}" rel="canonical" />`)
            .replace("</head>", `    ${cennikPreloads}\n  </head>`)
            .replace('<div id="root"></div>', fixShellOrphans(CENNIK_SHELL));
          if (cssAsset && cssAsset.type === "asset") {
            const escaped = cssAsset.fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const cssRe = new RegExp(`<link\\s+rel="stylesheet"[^>]*href="/${escaped}"[^>]*>`);
            const cssText = typeof cssAsset.source === "string" ? cssAsset.source : Buffer.from(cssAsset.source).toString("utf8");
            cennikHtml = cennikHtml.replace(cssRe, () => `<style>${cssText}</style>`);
          }
        }

                const kontaktChunk = Object.values(ctx.bundle).find(
          (item) => item.type === "chunk" && item.name === "Kontakt"
        );
        if (kontaktChunk && kontaktChunk.type === "chunk") {
          const kontaktTargets = [
            kontaktChunk.fileName,
            ...kontaktChunk.imports.filter(
              (f) => !f.includes("vendor-motion") && !html.includes(f)
            ),
          ].map((f) => `/${f}`);
          const kontaktPreloads = kontaktTargets
            .map((h) => `<link rel="modulepreload" crossorigin href="${h}" />`)
            .join("\n    ");
          const koTitle = "Kontakt - SŁODKOLANDIA wita: | Wynajem Atrakcji Radom";
          const koDesc = "Skontaktuj się z nami, aby wynająć atrakcje na Twoją imprezę. Szybka wycena i profesjonalna obsługa w Radomiu.";
          const koUrl = "https://www.slodkolandia.cba.pl/kontakt";
          kontaktHtml = html
            .replace(/<script>\(function\(\)\{var p=location\.pathname;var h=p==="\/"[\s\S]*?\}\)\(\);<\/script>\s*/, "")
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${koTitle}</title>`)
            .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${koDesc}" />`)
            .replace(/<meta\s+property="og:url"[\s\S]*?\/>/, `<meta property="og:url" content="${koUrl}" />`)
            .replace(/<meta\s+property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${koTitle}" />`)
            .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${koDesc}" />`)
            .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/, `<meta name="twitter:title" content="${koTitle}" />`)
            .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${koDesc}" />`)
            .replace(/<link\s+data-rh="true"[\s\S]*?rel="canonical"[\s\S]*?\/>/, `<link data-rh="true" href="${koUrl}" rel="canonical" />`)
            .replace("</head>", `    ${kontaktPreloads}\n  </head>`)
            .replace('<div id="root"></div>', fixShellOrphans(KONTAKT_SHELL));
          if (cssAsset && cssAsset.type === "asset") {
            const escaped = cssAsset.fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const cssRe = new RegExp(`<link\\s+rel="stylesheet"[^>]*href="/${escaped}"[^>]*>`);
            const cssText = typeof cssAsset.source === "string" ? cssAsset.source : Buffer.from(cssAsset.source).toString("utf8");
            kontaktHtml = kontaktHtml.replace(cssRe, () => `<style>${cssText}</style>`);
          }
        }

                const galeriaChunk = Object.values(ctx.bundle).find(
          (item) => item.type === "chunk" && item.name === "Galeria"
        );
        if (galeriaChunk && galeriaChunk.type === "chunk") {
          const galeriaTargets = [
            galeriaChunk.fileName,
            ...galeriaChunk.imports.filter(
              (f) => !f.includes("vendor-motion") && !html.includes(f)
            ),
          ].map((f) => `/${f}`);
          const galeriaPreloads = galeriaTargets
            .map((h) => `<link rel="modulepreload" crossorigin href="${h}" />`)
            .join("\n    ");
          const gaTitle = "Galeria Zdjęć - SŁODKOLANDIA wita: Atrakcje | Radom";
          const gaDesc = "Zobacz zdjęcia z naszych realizacji i eventów. Namioty, dmuchańce, wata cukrowa i uśmiechy dzieci w Radomiu.";
          const gaUrl = "https://www.slodkolandia.cba.pl/galeria";
          galeriaHtml = html
            .replace(/<script>\(function\(\)\{var p=location\.pathname;var h=p==="\/"[\s\S]*?\}\)\(\);<\/script>\s*/, "")
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${gaTitle}</title>`)
            .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${gaDesc}" />`)
            .replace(/<meta\s+property="og:url"[\s\S]*?\/>/, `<meta property="og:url" content="${gaUrl}" />`)
            .replace(/<meta\s+property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${gaTitle}" />`)
            .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${gaDesc}" />`)
            .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/, `<meta name="twitter:title" content="${gaTitle}" />`)
            .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${gaDesc}" />`)
            .replace(/<link\s+data-rh="true"[\s\S]*?rel="canonical"[\s\S]*?\/>/, `<link data-rh="true" href="${gaUrl}" rel="canonical" />`)
            .replace("</head>", `    ${galeriaPreloads}\n  </head>`)
            .replace('<div id="root"></div>', fixShellOrphans(GALERIA_SHELL));
          if (cssAsset && cssAsset.type === "asset") {
            const escaped = cssAsset.fileName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const cssRe = new RegExp(`<link\\s+rel="stylesheet"[^>]*href="/${escaped}"[^>]*>`);
            const cssText = typeof cssAsset.source === "string" ? cssAsset.source : Buffer.from(cssAsset.source).toString("utf8");
            galeriaHtml = galeriaHtml.replace(cssRe, () => `<style>${cssText}</style>`);
          }
        }

        const snippet = `<script>(function(){var p=location.pathname;if(p==="/konfigurator"||p==="/konfigurator/"||p==="/en/configurator"||p==="/en/configurator/"){${JSON.stringify(targets)}.forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.href=h;document.head.appendChild(l);});}})();</script>`;
        return html.replace("</head>", `    ${snippet}\n  </head>`);
      },
    },
    closeBundle() {
                                    if (galeriaHtml) {
        fs.writeFileSync(
          path.resolve(__dirname, "dist/client/galeria.html"),
          galeriaHtml,
          "utf8"
        );
      }
      if (kontaktHtml) {
        fs.writeFileSync(
          path.resolve(__dirname, "dist/client/kontakt.html"),
          kontaktHtml,
          "utf8"
        );
      }
      if (cennikHtml) {
        fs.writeFileSync(
          path.resolve(__dirname, "dist/client/cennik.html"),
          cennikHtml,
          "utf8"
        );
      }
      if (onasHtml) {
        fs.writeFileSync(
          path.resolve(__dirname, "dist/client/o-nas.html"),
          onasHtml,
          "utf8"
        );
      }
      if (ofertaHtml) {
        fs.writeFileSync(
          path.resolve(__dirname, "dist/client/oferta.html"),
          ofertaHtml,
          "utf8"
        );
      }
      if (configuratorHtml) {
        fs.writeFileSync(
          path.resolve(__dirname, "dist/client/konfigurator.html"),
          configuratorHtml,
          "utf8"
        );
      }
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