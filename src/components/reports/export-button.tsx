"use client";

import { useState } from "react";
import { Download, ChevronDown, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

const EXPORT_TYPES = [
  { value: "projects", label: "Projects (CSV)" },
  { value: "tasks", label: "Tasks (CSV)" },
  { value: "members", label: "Members (CSV)" },
  { value: "proposals", label: "Proposals (CSV)" },
  { value: "audit", label: "Audit Log (CSV)" },
  { value: "print-projects", label: "Projects (PDF)", icon: "print" },
  { value: "print-tasks", label: "Tasks (PDF)", icon: "print" },
  { value: "print-members", label: "Members (PDF)", icon: "print" },
  { value: "print-proposals", label: "Proposals (PDF)", icon: "print" },
] as const;

export function ExportButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);

  async function download(type: string) {
    setOpen(false);
    if (type.startsWith("print-")) {
      const reportType = type.replace("print-", "");
      window.open(`/reports/print?type=${reportType}`, "_blank");
      return;
    }
    setLoading(type);
    try {
      const res = await fetch(`/api/reports/export?type=${type}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.error ?? "Export failed");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      a.href = url;
      a.download = match?.[1] ?? `${type}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div style={{ position: "relative" }}>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen((v) => !v)}
        disabled={loading !== null}
      >
        <Download className="h-4 w-4 mr-1" />
        {loading ? "Exporting..." : "Export"}
        <ChevronDown className="h-3 w-3 ml-1" />
      </Button>
      {open && (
        <div
          className="absolute right-0 z-50 rounded-lg shadow-lg"
          style={{
            top: "calc(100% + 4px)",
            minWidth: 190,
            background: "var(--surface-card)",
            border: "1px solid var(--border)",
            padding: "4px",
          }}
        >
          {EXPORT_TYPES.map((t, i) => {
            const isPrint = t.value.startsWith("print-");
            const prevIsPrint = i > 0 && EXPORT_TYPES[i - 1].value.startsWith("print-");
            const showDivider = isPrint && !prevIsPrint;
            return (
              <div key={t.value}>
                {showDivider && (
                  <div style={{ height: 1, background: "var(--border)", margin: "4px 0" }} />
                )}
                <button
                  onClick={() => download(t.value)}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors"
                  style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-primary)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--surface-hover)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  {isPrint
                    ? <Printer style={{ width: 13, height: 13, color: "var(--text-muted)", flexShrink: 0 }} />
                    : <Download style={{ width: 13, height: 13, color: "var(--text-muted)", flexShrink: 0 }} />
                  }
                  {t.label}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
