"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

const CATEGORIES = [
  { value: "all", label: "All Data" },
  { value: "projects", label: "Projects" },
  { value: "tasks", label: "Tasks" },
  { value: "members", label: "Members" },
  { value: "workflows", label: "Workflows" },
  { value: "proposals", label: "Proposals" },
  { value: "audit", label: "Audit Log" },
  { value: "templates", label: "Templates" },
];

const FORMATS = [
  { value: "json", label: "JSON" },
  { value: "csv", label: "CSV" },
  { value: "pdf", label: "PDF" },
];

export function OrgExportPanel() {
  const [category, setCategory] = useState("all");
  const [format, setFormat] = useState("json");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/settings/export?category=${category}&format=${format}`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError((j as { error?: string }).error ?? "Export failed");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `org-export-${category}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Export failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-6 space-y-5">
      <div>
        <label className="text-sm font-medium text-[var(--text-primary)] block mb-2">
          Data category
        </label>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setCategory(c.value)}
              className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                category === c.value
                  ? "bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]"
                  : "border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-[var(--text-primary)] block mb-2">Format</label>
        <div className="flex gap-2">
          {FORMATS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFormat(f.value)}
              className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                format === f.value
                  ? "bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]"
                  : "border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Button onClick={handleExport} disabled={loading}>
        <Download className="h-4 w-4 mr-2" />
        {loading ? "Exporting…" : "Export"}
      </Button>

      <p className="text-xs text-[var(--text-muted)]">
        Export is restricted to administrators. All export actions are recorded in the audit log.
      </p>
    </div>
  );
}
