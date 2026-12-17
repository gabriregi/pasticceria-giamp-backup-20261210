"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang } from "@/data/menuEn";

const KEY = "giamp:lang";

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Inline translation: t("Ciao", "Hello"). */
  t: (it: string, en: string) => string;
}

const LangContext = createContext<LangContextValue>({ lang: "it", setLang: () => {}, t: (it) => it });

/**
 * Customer-facing language. First visit: follows the phone's language (Italian → it, anything else → en).
 * The counter (staff) screens stay in Italian and simply don't call t().
 */
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("it");

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "it" || saved === "en") setLangState(saved);
    else setLangState(navigator.language?.toLowerCase().startsWith("it") ? "it" : "en");
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<LangContextValue>(
    () => ({ lang, setLang, t: (it, en) => (lang === "en" ? en : it) }),
    [lang, setLang],
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);
