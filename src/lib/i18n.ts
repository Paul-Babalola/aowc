export type SupportedLocale = string; // e.g. "en", "en-GB", "fr", "de"

// ── Translation dictionary ────────────────────────────────────────────────────

type TranslationKey =
  | "nav.dashboard" | "nav.projects" | "nav.workflows" | "nav.proposals"
  | "nav.people" | "nav.teams" | "nav.knowledge" | "nav.reports" | "nav.settings"
  | "nav.notifications"
  | "common.save" | "common.cancel" | "common.delete" | "common.edit"
  | "common.create" | "common.close" | "common.back" | "common.search"
  | "common.loading" | "common.noResults" | "common.required"
  | "status.active" | "status.planning" | "status.completed" | "status.cancelled"
  | "status.onTrack" | "status.atRisk" | "status.offTrack"
  | "priority.critical" | "priority.high" | "priority.medium" | "priority.low";

const translations: Record<string, Partial<Record<TranslationKey, string>>> = {
  fr: {
    "nav.dashboard": "Tableau de bord",
    "nav.projects": "Projets",
    "nav.workflows": "Flux de travail",
    "nav.proposals": "Propositions",
    "nav.people": "Personnes",
    "nav.teams": "Équipes",
    "nav.knowledge": "Connaissances",
    "nav.reports": "Rapports",
    "nav.settings": "Paramètres",
    "nav.notifications": "Notifications",
    "common.save": "Enregistrer",
    "common.cancel": "Annuler",
    "common.delete": "Supprimer",
    "common.edit": "Modifier",
    "common.create": "Créer",
    "common.close": "Fermer",
    "common.back": "Retour",
    "common.search": "Rechercher",
    "common.loading": "Chargement…",
    "common.noResults": "Aucun résultat",
    "common.required": "Obligatoire",
    "status.active": "Actif",
    "status.planning": "Planification",
    "status.completed": "Terminé",
    "status.cancelled": "Annulé",
    "status.onTrack": "En bonne voie",
    "status.atRisk": "À risque",
    "status.offTrack": "Hors piste",
    "priority.critical": "Critique",
    "priority.high": "Élevée",
    "priority.medium": "Moyenne",
    "priority.low": "Faible",
  },
};

/** Translate a key to the given locale, falling back to the English default. */
export type Translations = Record<TranslationKey, string>;

export function t(key: TranslationKey, locale: SupportedLocale = "en"): string {
  const lang = locale.split("-")[0].toLowerCase();
  return translations[lang]?.[key] ?? defaultTranslations[key];
}

const defaultTranslations: Record<TranslationKey, string> = {
  "nav.dashboard": "Dashboard",
  "nav.projects": "Projects",
  "nav.workflows": "Workflows",
  "nav.proposals": "Proposals",
  "nav.people": "People",
  "nav.teams": "Teams",
  "nav.knowledge": "Knowledge",
  "nav.reports": "Reports",
  "nav.settings": "Settings",
  "nav.notifications": "Notifications",
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.delete": "Delete",
  "common.edit": "Edit",
  "common.create": "Create",
  "common.close": "Close",
  "common.back": "Back",
  "common.search": "Search",
  "common.loading": "Loading…",
  "common.noResults": "No results",
  "common.required": "Required",
  "status.active": "Active",
  "status.planning": "Planning",
  "status.completed": "Completed",
  "status.cancelled": "Cancelled",
  "status.onTrack": "On Track",
  "status.atRisk": "At Risk",
  "status.offTrack": "Off Track",
  "priority.critical": "Critical",
  "priority.high": "High",
  "priority.medium": "Medium",
  "priority.low": "Low",
};

export const en: Translations = defaultTranslations;

export function getTranslations(locale: SupportedLocale): Translations {
  const lang = locale.split("-")[0].toLowerCase();
  const overrides = translations[lang] ?? {};
  return { ...defaultTranslations, ...overrides } as Translations;
}

export function formatDate(
  date: Date | string | null | undefined,
  locale: SupportedLocale = "en",
  options?: Intl.DateTimeFormatOptions,
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, options ?? { month: "short", day: "numeric", year: "numeric" }).format(d);
}

export function formatRelative(date: Date | string | null | undefined, locale: SupportedLocale = "en"): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  const diffMs = d.getTime() - Date.now();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (diffDays === 0) return rtf.format(0, "day");
  if (Math.abs(diffDays) < 7) return rtf.format(diffDays, "day");
  if (Math.abs(diffDays) < 30) return rtf.format(Math.round(diffDays / 7), "week");
  return formatDate(d, locale);
}

export function formatCurrency(
  amount: number | string | null | undefined,
  currency = "USD",
  locale: SupportedLocale = "en",
): string {
  if (amount === null || amount === undefined) return "—";
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(Number(amount));
}
