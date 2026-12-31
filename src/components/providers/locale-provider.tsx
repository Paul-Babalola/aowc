"use client";
import { createContext, useContext } from "react";
import type { Translations } from "@/lib/i18n/en";
import { en } from "@/lib/i18n/en";

const LocaleContext = createContext<{ t: Translations; locale: string }>({ t: en, locale: "en" });

export function LocaleProvider({
  children,
  locale,
  translations,
}: {
  children: React.ReactNode;
  locale: string;
  translations: Translations;
}) {
  return <LocaleContext.Provider value={{ t: translations, locale }}>{children}</LocaleContext.Provider>;
}

export function useTranslation() {
  return useContext(LocaleContext);
}
