"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface StatusRow {
  key: string;
  label: string;
  category: "NOT_STARTED" | "ACTIVE" | "WAITING" | "COMPLETED" | "CANCELLED";
}

const CATEGORIES = ["NOT_STARTED", "ACTIVE", "WAITING", "COMPLETED", "CANCELLED"] as const;
const CATEGORY_LABELS: Record<string, string> = {
  NOT_STARTED: "Not Started",
  ACTIVE: "Active",
  WAITING: "Waiting",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export default function TaskStatusesPage() {
  const [statuses, setStatuses] = useState<StatusRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch("/api/settings/task-statuses")
      .then((r) => r.json())
      .then((d) => { setStatuses(d.statuses ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  function update(idx: number, field: keyof StatusRow, value: string) {
    setStatuses((rows) => rows.map((r, i) => i === idx ? { ...r, [field]: value } : r));
  }

  function addRow() {
    setStatuses((rows) => [...rows, { key: "", label: "", category: "ACTIVE" }]);
  }

  function removeRow(idx: number) {
    setStatuses((rows) => rows.filter((_, i) => i !== idx));
  }

  async function save() {
    setError(null);
    setSuccess(false);
    setSaving(true);
    try {
      const res = await fetch("/api/settings/task-statuses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statuses }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Failed to save");
      } else {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="h-40 rounded-xl bg-[var(--surface-bg)] animate-pulse" />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>Task Statuses</h2>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
          Define the workflow statuses available for tasks in this organisation.
          Keys must be lowercase with underscores only (e.g. <code>in_progress</code>).
        </p>
      </div>

      <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: "var(--surface-bg)", borderBottom: "1px solid var(--border)" }}>
              <th className="px-3 py-2 text-left text-xs font-medium" style={{ color: "var(--text-muted)", width: 32 }} />
              <th className="px-3 py-2 text-left text-xs font-medium" style={{ color: "var(--text-muted)" }}>Key</th>
              <th className="px-3 py-2 text-left text-xs font-medium" style={{ color: "var(--text-muted)" }}>Label</th>
              <th className="px-3 py-2 text-left text-xs font-medium" style={{ color: "var(--text-muted)" }}>Category</th>
              <th className="px-3 py-2" style={{ width: 40 }} />
            </tr>
          </thead>
          <tbody>
            {statuses.map((row, idx) => (
              <tr key={idx} style={{ borderBottom: "1px solid var(--border)" }}>
                <td className="px-2 py-1.5 text-center">
                  <GripVertical className="h-4 w-4 inline" style={{ color: "var(--text-muted)" }} />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={row.key}
                    onChange={(e) => update(idx, "key", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                    placeholder="in_progress"
                    className="font-mono text-xs"
                    style={{ height: 32 }}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={row.label}
                    onChange={(e) => update(idx, "label", e.target.value)}
                    placeholder="In Progress"
                    style={{ height: 32 }}
                  />
                </td>
                <td className="px-2 py-1.5">
                  <select
                    value={row.category}
                    onChange={(e) => update(idx, "category", e.target.value)}
                    className="w-full rounded-md border text-sm px-2"
                    style={{
                      height: 32,
                      background: "var(--surface-card)",
                      borderColor: "var(--border)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                    ))}
                  </select>
                </td>
                <td className="px-2 py-1.5">
                  <button
                    onClick={() => removeRow(idx)}
                    className="p-1 rounded hover:bg-[var(--status-danger-bg)] transition-colors"
                    aria-label="Remove row"
                  >
                    <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--status-danger)" }} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={addRow}>
          <Plus className="h-4 w-4 mr-1" />
          Add Status
        </Button>
        <Button size="sm" onClick={save} disabled={saving || statuses.length === 0}>
          {saving ? "Saving…" : "Save Changes"}
        </Button>
        {success && <span className="text-sm" style={{ color: "var(--status-success)" }}>Saved!</span>}
        {error && <span className="text-sm" style={{ color: "var(--status-danger)" }}>{error}</span>}
      </div>
    </div>
  );
}
