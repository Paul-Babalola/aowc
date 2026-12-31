"use client";

import { useLocale } from "./locale-context";
import { t, type TranslationKey } from "./translations";

export function useTranslation() {
  const locale = useLocale();
  return {
    t: (key: TranslationKey) => t(key, locale),
    locale,
  };
}
