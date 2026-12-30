"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface OrgFormProps {
  org: { id: string; name: string; slug: string; locale: string };
}

const LOCALES = [
  { value: "en", label: "English" },
  { value: "fr", label: "French" },
  { value: "es", label: "Spanish" },
];

export function OrgForm({ org }: OrgFormProps) {
  const [name, setName] = useState(org.name);
  const [locale, setLocale] = useState(org.locale);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/settings/organization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, locale }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-md">
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Organisation Name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Slug</label>
        <input
          value={org.slug}
          disabled
          className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--text-muted)] bg-[var(--surface-bg)] cursor-not-allowed"
        />
        <p className="text-xs text-[var(--text-muted)]">Slug cannot be changed after creation.</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Locale</label>
        <select
          value={locale}
          onChange={(e) => setLocale(e.target.value)}
          className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
        >
          {LOCALES.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      <Button type="submit" size="sm" disabled={saving}>
        {saving ? "Saving…" : saved ? "Saved!" : "Save Changes"}
      </Button>
    </form>
  );
}
