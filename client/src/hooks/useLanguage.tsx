import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from "react";
import { Language, PageKey, defaultLang as appDefaultLang, supportedLngs, findPageKeyByLocalizedPath } from "@/config/paths";

interface LanguageContextType {
  language: Language;
  setLanguage: (
    lang: Language,
    options?: { preventNavigation?: boolean }
  ) => void;
  t: (
    key: string,
    replacements?: Record<string, string | number | undefined | null>,
    fallback?: string
  ) => string;
  isLanguageInitialized: boolean;
}

import { plTranslations } from "./translationsPl";

export interface PendingLangScroll {
  y: number;
  pageKey: PageKey | null;
  ts: number;
}

let pendingLangScroll: PendingLangScroll | null = null;

export function getPendingLangScroll(): PendingLangScroll | null {
  if (pendingLangScroll && Date.now() - pendingLangScroll.ts > 1000) {
    pendingLangScroll = null;
  }
  return pendingLangScroll;
}

export function clearPendingLangScroll(): void {
  pendingLangScroll = null;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

const LANGUAGE_LOADERS: Partial<
  Record<Language, () => Promise<Record<string, string>>>
> = {
  en: () => import("./translationsEn").then((m) => m.enTranslations),
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== "undefined") {
      const firstSegment = window.location.pathname
        .split("/")
        .filter(Boolean)[0] as Language | undefined;
      if (firstSegment && supportedLngs.includes(firstSegment)) {
        return firstSegment;
      }
    }
    return appDefaultLang;
  });
  const [dicts, setDicts] = useState<
    Partial<Record<Language, Record<string, string>>>
  >({ [appDefaultLang]: plTranslations });
  const [isLanguageInitialized, setIsLanguageInitialized] = useState<boolean>(
    () => language === appDefaultLang || !LANGUAGE_LOADERS[language]
  );

  useEffect(() => {
    const loader = LANGUAGE_LOADERS[language];
    if (!loader || dicts[language]) {
      if (!isLanguageInitialized) setIsLanguageInitialized(true);
      return;
    }
    let active = true;
    loader()
      .then((loadedDict) => {
        if (!active) return;
        setDicts((prev) => ({ ...prev, [language]: loadedDict }));
        setIsLanguageInitialized(true);
      })
      .catch(() => {
        if (active) setIsLanguageInitialized(true);
      });
    return () => {
      active = false;
    };
  }, [language, dicts, isLanguageInitialized]);

  const setLanguage = (
    newLang: Language,
    options?: { preventNavigation?: boolean }
  ) => {
    if (
      typeof window !== "undefined" &&
      newLang !== language &&
      !options?.preventNavigation
    ) {
      const { pageKey } = findPageKeyByLocalizedPath(window.location.pathname);
      pendingLangScroll = { y: window.scrollY, pageKey, ts: Date.now() };
    }
    setLanguageState(newLang);
  };

  const t = (
    key: string,
    replacements?: Record<string, string | number | undefined | null>,
    fallback?: string
  ): string => {
    const activeDict = dicts[language] ?? plTranslations;
    let translation = activeDict[key] ?? plTranslations[key];
    if (translation === undefined) {
      if (fallback !== undefined) {
        translation = fallback;
      } else if (replacements?.defaultValue) {
        translation = String(replacements.defaultValue);
      } else {
        translation = key;
      }
    }
    if (replacements && typeof translation === "string") {
      Object.keys(replacements).forEach((placeholder) => {
        if (placeholder === "defaultValue") return;
        const regex = new RegExp(`{${placeholder}}`, "g");
        const replacementValue = replacements[placeholder];
        if (replacementValue !== undefined && replacementValue !== null) {
          translation = (translation as string).replace(
            regex,
            String(replacementValue)
          );
        }
      });
    }
    const result = translation || key;
    return language === "pl" && !key.startsWith("meta.") && !key.startsWith("seo.") && !key.startsWith("configurator.unit.")
      ? fixPolishOrphans(result)
      : result;
  };

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, t, isLanguageInitialized }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

const PL_ORPHAN_RE = /(^|[\s(\["„])([aiouwzAIOUWZ]) +/g;
const PL_UNIT_RE = /(\d) +(km|PLN|z\u0142|m\u00B2?|cm|kg|h|min|os\.?|szt\.?)(?![a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ\d])/gi;
function fixPolishOrphans(text: string): string {
  if (!text || text.includes("://") || text.includes("@")) return text;
  return text
    .replace(PL_ORPHAN_RE, "$1$2\u00A0")
    .replace(PL_ORPHAN_RE, "$1$2\u00A0")
    .replace(PL_UNIT_RE, "$1\u00A0$2");
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
