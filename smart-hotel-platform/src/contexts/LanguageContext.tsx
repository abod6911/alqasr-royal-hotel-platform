import React, { createContext, useContext, useEffect, useState } from "react";
import { SUPPORTED_LANGUAGES, UI_TRANSLATIONS, pickLocalized } from "../i18n/translations";
import type { LanguageCode, LocalizedText } from "../types/hotel";

const LANG_STORAGE_KEY = "smart_hotel_lang_v1";

interface LanguageContextValue {
  lang: LanguageCode;
  dir: "rtl" | "ltr";
  setLang: (lang: LanguageCode) => void;
  t: (key: string) => string;
  loc: (text: LocalizedText | undefined) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    if (typeof window === "undefined") return "ar";
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
    if (saved && SUPPORTED_LANGUAGES.some((item) => item.code === saved)) {
      return saved;
    }
    return "ar";
  });

  const currentMeta =
    SUPPORTED_LANGUAGES.find((item) => item.code === lang) ?? SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = currentMeta.dir;
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  }, [lang, currentMeta.dir]);

  const setLang = (next: LanguageCode) => {
    setLangState(next);
  };

  const t = (key: string): string => {
    const entry = UI_TRANSLATIONS[key];
    if (!entry) return key;
    return entry[lang] || entry.en || entry.ar || key;
  };

  const loc = (text: LocalizedText | undefined): string => {
    return pickLocalized(text, lang);
  };

  return (
    <LanguageContext.Provider
      value={{ lang, dir: currentMeta.dir, setLang, t, loc }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return ctx;
}
