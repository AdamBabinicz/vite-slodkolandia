import React, { Suspense, lazy, useEffect, useRef } from "react";
import { Switch, Route, useLocation, Router as WouterRouter } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ScrollToTopButton from "./components/ScrollToTopButton";
import Home from "./pages/Home";

const Oferta = lazy(() => import("./pages/Oferta"));
const Opinie = lazy(() => import("./pages/Opinie"));
const Galeria = lazy(() => import("./pages/Galeria"));
const Cennik = lazy(() => import("./pages/Cennik"));
const Kontakt = lazy(() => import("./pages/Kontakt"));
const ONas = lazy(() => import("./pages/ONas"));
const Regulamin = lazy(() => import("@/components/Regulamin"));
const PolitykaPrywatnosci = lazy(() => import("@/components/PolitykaPrywatnosci"));
const Konfigurator = lazy(() => import("./pages/Konfigurator"));
const WynajemNamiotowRadom = lazy(() => import("./pages/WynajemNamiotowRadom"));
const NotFound = lazy(() => import("./pages/not-found"));
import { LanguageProvider, useLanguage, getPendingLangScroll, clearPendingLangScroll } from "@/hooks/useLanguage";
import {
  getLocalizedPath,
  findPageKeyByLocalizedPath,
  PAGE_KEYS,
  defaultLang,
  getInternalRoutePath,
  getLocalizedSlug,
  Language,
} from "@/config/paths";
import SEOHead from "@/components/SEOHead";

function ScrollRestoration() {
  const [location] = useLocation();

  useEffect(() => {
    const pending = getPendingLangScroll();
    if (pending) {
      const { pageKey } = findPageKeyByLocalizedPath(window.location.pathname);
      if (pageKey === pending.pageKey) {
        const restore = () => {
          window.scrollTo({ top: pending.y, behavior: "instant" as ScrollBehavior });
        };
        const raf = requestAnimationFrame(restore);
        const timer = setTimeout(restore, 80);
        return () => {
          cancelAnimationFrame(raf);
          clearTimeout(timer);
        };
      }
      clearPendingLangScroll();
    }

    const timer = setTimeout(() => {
      window.scrollTo(0, 0);
    }, 0);

    return () => clearTimeout(timer);
  }, [location]);

  return null;
}

function LanguageRouterLogic() {
  const [wouterLocation, navigate] = useLocation();
  const {
    language: contextLanguage,
    setLanguage: setGlobalLanguage,
    isLanguageInitialized,
  } = useLanguage();
  const logicRunCounter = useRef(0);
  const userInitiatedLangChangeRef = useRef<Language | null>(null);

  const normalizePathForComparison = (p: string) => {
    const [pathPart, hashPart] = p.split("#");
    const normalizedPath = pathPart.replace(/\/+$/, "") || "/";
    return hashPart ? `${normalizedPath}#${hashPart}` : normalizedPath;
  };

  useEffect(() => {
    if (!isLanguageInitialized) return;
    if (userInitiatedLangChangeRef.current === contextLanguage) return;
    userInitiatedLangChangeRef.current = contextLanguage;
    logicRunCounter.current = 0;
    const currentBrowserFullPath = window.location.pathname + window.location.search + window.location.hash;
    const {
      pageKey: currentPageKeyFromUrl,
      lang: langCurrentlyInUrl,
      hashKey: currentHashKeyFromUrl,
    } = findPageKeyByLocalizedPath(currentBrowserFullPath);
    if (langCurrentlyInUrl !== contextLanguage) {
      const targetPageKeyForNav =
        currentPageKeyFromUrl && currentPageKeyFromUrl !== PAGE_KEYS.NOT_FOUND
          ? currentPageKeyFromUrl
          : PAGE_KEYS.HOME;
      const newAbsolutePathTarget = getLocalizedPath(
        targetPageKeyForNav,
        contextLanguage,
        currentHashKeyFromUrl || undefined
      );
      let relativePathForNavigate = getInternalRoutePath(
        targetPageKeyForNav,
        contextLanguage
      );
      if (currentHashKeyFromUrl) {
        const hashSlug = getLocalizedSlug(
          currentHashKeyFromUrl,
          contextLanguage
        );
        if (hashSlug) relativePathForNavigate += `#${hashSlug}`;
      }
      const normalizedCurrent = normalizePathForComparison(
        currentBrowserFullPath
      );
      const normalizedNewTargetAbsolute = normalizePathForComparison(
        newAbsolutePathTarget
      );
      if (normalizedCurrent !== normalizedNewTargetAbsolute) {
        navigate(relativePathForNavigate, { replace: true });
      } else {
        userInitiatedLangChangeRef.current = null;
      }
    } else {
      userInitiatedLangChangeRef.current = null;
    }
  }, [contextLanguage, isLanguageInitialized, navigate, wouterLocation]);

  useEffect(() => {
    if (!isLanguageInitialized) return;
    const currentBrowserFullPathForCheck = window.location.pathname + window.location.search + window.location.hash;
    const { lang: langInCurrentUrlCheck } = findPageKeyByLocalizedPath(
      currentBrowserFullPathForCheck
    );
    if (
      userInitiatedLangChangeRef.current === contextLanguage &&
      langInCurrentUrlCheck !== contextLanguage
    )
      return;
    logicRunCounter.current += 1;
    const runId = logicRunCounter.current;
    const currentBrowserFullPath = window.location.pathname + window.location.search + window.location.hash;
    if (runId > 6) {
      logicRunCounter.current = 0;
      userInitiatedLangChangeRef.current = null;
      return;
    }
    const {
      pageKey: parsedPageKeyFromUrl,
      lang: langDetectedInUrl,
      hashKey: parsedHashKeyFromUrl,
    } = findPageKeyByLocalizedPath(currentBrowserFullPath);
    if (langDetectedInUrl !== contextLanguage) {
      setGlobalLanguage(langDetectedInUrl, { preventNavigation: true });
      return;
    }
    if (!parsedPageKeyFromUrl || parsedPageKeyFromUrl === PAGE_KEYS.NOT_FOUND) {
      logicRunCounter.current = 0;
      if (userInitiatedLangChangeRef.current === contextLanguage) {
        userInitiatedLangChangeRef.current = null;
      }
      return;
    }
    const pageKeyToUse = parsedPageKeyFromUrl;
    const canonicalAbsolutePath = getLocalizedPath(
      pageKeyToUse,
      contextLanguage,
      parsedHashKeyFromUrl || undefined
    );
    const normalizedCurrent = normalizePathForComparison(
      currentBrowserFullPath
    );
    const normalizedCanonical = normalizePathForComparison(
      canonicalAbsolutePath
    );
    if (normalizedCurrent !== normalizedCanonical) {
      let relativePathForNavigate = getInternalRoutePath(
        pageKeyToUse,
        contextLanguage
      );
      if (parsedHashKeyFromUrl) {
        const hashSlug = getLocalizedSlug(
          parsedHashKeyFromUrl,
          contextLanguage
        );
        if (hashSlug) relativePathForNavigate += `#${hashSlug}`;
      }
      navigate(relativePathForNavigate, { replace: true });
      return;
    } else {
      logicRunCounter.current = 0;
      if (userInitiatedLangChangeRef.current === contextLanguage) {
        userInitiatedLangChangeRef.current = null;
      }
    }
  }, [
    wouterLocation,
    contextLanguage,
    isLanguageInitialized,
    setGlobalLanguage,
    navigate,
  ]);

  return null;
}

function RouteSuspenseFallback() {
  const isKonf = typeof window !== "undefined" && /^\/(konfigurator|en\/configurator)\/?$/.test(window.location.pathname);
    const isOferta = typeof window !== "undefined" && /^\/(oferta|en\/offer)\/?$/.test(window.location.pathname);
  if (isOferta) {
    return (
      <div className="pt-16 min-h-screen">
        <section className="py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-2xl md:text-4xl font-bold text-slate-800 dark:text-white mb-6">Nasza Oferta Atrakcji Eventowych</h1>
              <p className="text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Odkryj pełną gamę profesjonalnych atrakcji i usług eventowych. Od namiotów imprezowych po kompleksową obsługę wydarzeń.</p>
              <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-base md:text-lg px-4 py-2 bg-white/80 dark:bg-card dark:text-card-foreground">Namioty do 30 km • atrakcje do 100 km</div>
            </div>
          </div>
        </section>
      </div>
    );
  }
    const isONas = typeof window !== "undefined" && /^\/(o-nas|en\/about-us)\/?$/.test(window.location.pathname);
  if (isONas) {
    return (
      <div className="pt-16 min-h-screen">
        <section className="py-20 bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-slate-900 dark:to-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full" />
              </div>
              <h1 className="text-2xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 mb-6">O Naszej Firmie</h1>
              <p className="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Jesteśmy firmą z pasją do tworzenia niezapomnianych chwil. Specjalizujemy się w wynajmie atrakcji eventowych, które sprawiają, że każda impreza staje się wyjątkowa.</p>
              <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">Namioty do 30 km • atrakcje do 100 km</div>
            </div>
          </div>
        </section>
      </div>
    );
  }
    const isCennik = typeof window !== "undefined" && /^\/(cennik|en\/pricing)\/?$/.test(window.location.pathname);
  if (isCennik) {
    return (
      <div className="pt-16 min-h-screen">
        <section className="py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full" />
              </div>
              <h1 className="text-2xl md:text-4xl font-bold text-slate-800 dark:text-white mb-6">Cennik Naszych Usług</h1>
              <p className="text-lg md:text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Przejrzyste stawki i indywidualne wyceny. Bezpłatny dowóz do 30 km od Radomia — namioty i meble do 30 km, a dmuchańce, watę, popcorn i fontannę do 100 km.</p>
              <div className="flex flex-wrap justify-center gap-3 md:gap-4">
                <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2 bg-white/80 dark:bg-card dark:text-card-foreground">{"\u{1F69A}"} Darmowy transport do 30 km</div>
                <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2 bg-white/80 dark:bg-card dark:text-card-foreground">{"\u{1F6E0}\uFE0F"} Montaż i demontaż w cenie</div>
                <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-sm md:text-base px-3 py-1.5 md:px-4 md:py-2 bg-white/80 dark:bg-card dark:text-card-foreground">{"\u{1F6E1}\uFE0F"} Ubezpieczenie OC</div>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }
    const isKontakt = typeof window !== "undefined" && /^\/(kontakt|en\/contact)\/?$/.test(window.location.pathname);
  if (isKontakt) {
    return (
      <div className="pt-16 min-h-screen">
        <section className="py-20 bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-slate-900 dark:to-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full" />
              </div>
              <h1 className="text-2xl md:text-4xl font-bold text-slate-800 dark:text-slate-100 mb-6">Skontaktuj się z Nami</h1>
              <p className="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Zorganizujmy razem Twoją niezapomnianą imprezę! Skontaktuj się z nami już dziś i sprawdź dostępność na Twój termin.</p>
              <div className="flex flex-wrap justify-center gap-4">
                <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">{"\u26A1"} Szybka odpowiedź</div>
                <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">{"\u{1F4AC}"} Darmowa konsultacja</div>
                <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-secondary text-secondary-foreground">{"\u{1F4CB}"} Indywidualne wyceny</div>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }
    const isGaleria = typeof window !== "undefined" && /^\/(galeria|en\/gallery)\/?$/.test(window.location.pathname);
  if (isGaleria) {
    return (
      <div className="pt-16 min-h-screen">
        <section className="py-12 md:py-20 bg-gradient-to-br from-sky-100 to-emerald-100 dark:from-slate-900 dark:to-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-sky-500 to-emerald-500 rounded-full" />
              </div>
              <h1 className="text-4xl md:text-5xl font-bold text-slate-800 dark:text-white mb-6">Zobacz Nasze Atrakcje w Akcji!</h1>
              <p className="text-xl text-slate-600 dark:text-slate-300 max-w-3xl mx-auto mb-8">Galeria zdjęć z naszych realizacji eventowych. Odkryj, jak wyglądają nasze atrakcje na prawdziwych imprezach i eventach w Radomiu i okolicach.</p>
              <div className="inline-flex items-center rounded-full border border-transparent font-semibold text-lg px-4 py-2 bg-white/80 dark:bg-card dark:text-card-foreground">Ponad 500 zrealizowanych eventów</div>
            </div>
          </div>
        </section>
      </div>
    );
  }
  if (!isKonf) return <div className="min-h-screen" />;
  return (
    <section className="pt-24 pb-16 md:pt-28 md:pb-20 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold mb-3 bg-sky-100 text-sky-900 dark:bg-emerald-950 dark:text-emerald-200">Konfigurator Eventowy</div>
          <h1 className="text-3xl md:text-5xl font-bold text-slate-900 dark:text-slate-100 mb-3">Zaplanuj Imprezę na Swoim Terenie</h1>
          <p className="text-base md:text-lg text-slate-600 dark:text-slate-300">Wybierz sprzęt, podaj wymiary terenu (zdjęcie orientacyjne — opcjonalne) i odbierz plan sytuacyjny 2D w skali 1:1 oraz gotową wycenę.</p>
        </div>
      </div>
    </section>
  );
}

function AppRoutes() {
  const { language } = useLanguage();
  return (
    <Suspense fallback={<RouteSuspenseFallback />}>
      <Switch>
      <Route
        path={getInternalRoutePath(PAGE_KEYS.HOME, language)}
        component={Home}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.ABOUT, language)}
        component={ONas}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.OFFER, language)}
        component={Oferta}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.GALLERY, language)}
        component={Galeria}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.PRICING, language)}
        component={Cennik}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.CONTACT, language)}
        component={Kontakt}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.TERMS, language)}
        component={Regulamin}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.PRIVACY_POLICY, language)}
        component={PolitykaPrywatnosci}
      />
      <Route
        path={getInternalRoutePath(PAGE_KEYS.REVIEWS, language)}
        component={Opinie}
      />
      <Route path={getInternalRoutePath(PAGE_KEYS.CONFIGURATOR, language)} component={Konfigurator} />
      <Route path={getInternalRoutePath(PAGE_KEYS.TENTS_LANDING, language)} component={WynajemNamiotowRadom} />
      <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function AppMainContent() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <ScrollRestoration />
        <AppRoutes />
      </main>
      <Footer />
      <ScrollToTopButton />
    </div>
  );
}

function LanguageAwareRouter() {
  const { language, isLanguageInitialized } = useLanguage();
  if (!isLanguageInitialized) return null;
  const base = language === defaultLang ? "" : `/${language}`;
  const routerKey = `main-router-${base || "root"}`;
  return (
    <WouterRouter key={routerKey} base={base}>
      <SEOHead />
      <LanguageRouterLogic />
      <AppMainContent />
    </WouterRouter>
  );
}

function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <TooltipProvider>
            <Toaster />
            <LanguageAwareRouter />
          </TooltipProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
