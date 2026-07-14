"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { detectLocale, type Locale } from "./messages";

type I18nContextValue = { locale: Locale; setLocale: (l: Locale) => void };

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // SSR 既定は ja。マウント後に localStorage → ブラウザ言語 で上書き（useSystemTheme と同方式）。
  const [locale, setLocaleState] = useState<Locale>("ja");

  useEffect(() => {
    const stored = window.localStorage.getItem("locale");
    if (stored === "ja" || stored === "en") {
      setLocaleState(stored);
    } else {
      setLocaleState(detectLocale(navigator.language));
    }
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    window.localStorage.setItem("locale", l);
  };

  return <I18nContext.Provider value={{ locale, setLocale }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
