"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const LOCALES = [
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
] as const;

export function LocaleSwitcher({ currentLocale }: { currentLocale: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function switchLocale(locale: string) {
    if (locale === currentLocale || loading) return;
    setLoading(true);
    await fetch("/api/me/locale", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale }),
    });
    setLoading(false);
    window.location.reload();
  }

  return (
    <div
      className="flex items-center rounded-md overflow-hidden"
      style={{ border: "1px solid var(--border)", background: "var(--surface-bg)" }}
    >
      {LOCALES.map(({ code, label }) => {
        const active = code === currentLocale;
        return (
          <button
            key={code}
            onClick={() => switchLocale(code)}
            disabled={loading || active}
            style={{
              padding: "3px 8px",
              fontSize: 11,
              fontWeight: active ? 700 : 400,
              color: active ? "var(--brand-primary)" : "var(--text-muted)",
              background: active ? "var(--surface-card)" : "transparent",
              border: "none",
              cursor: active ? "default" : "pointer",
              lineHeight: 1.5,
              transition: "color 150ms",
            }}
            onMouseEnter={(e) => {
              if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-primary)";
            }}
            onMouseLeave={(e) => {
              if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-muted)";
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
