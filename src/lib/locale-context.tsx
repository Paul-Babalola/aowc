"use client";

import React, { createContext, useContext } from "react";
import type { SupportedLocale } from "./i18n";

const LocaleContext = createContext<SupportedLocale>("en");

export const useLocale = () => useContext(LocaleContext);

export function LocaleProvider({ locale, children }: { locale: SupportedLocale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}
