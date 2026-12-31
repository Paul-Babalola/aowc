import { en } from "./en";
import { fr } from "./fr";

export type Locale = "en" | "fr";
export type { Translations } from "./en";

const translations = { en, fr };

export function getTranslations(locale: string) {
  return translations[locale as Locale] ?? en;
}

export { en, fr };
