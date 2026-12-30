"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

const CATEGORIES = ["TASK", "PROJECT", "WORKFLOW_INSTANCE", "AUDIT_LOG", "NOTIFICATION", "SESSION"];

interface RetentionPolicy {
  id: string;
  dataCategory: string;
  retentionDays: number;
  legalHold: boolean;
}

interface RetentionFormProps {
  policies: RetentionPolicy[];
}

export function RetentionForm({ policies }: RetentionFormProps) {
  const router = useRouter();
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [days, setDays] = useState(90);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/retention", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataCategory: category, retentionDays: days }),
      });
      if (!res.ok) throw new Error("Failed to save");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      await fetch(`/api/settings/retention/${id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Existing policies */}
      {policies.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--surface-bg)] border-b border-[var(--border)]">
                <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Category</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Retention (days)</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Legal Hold</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {policies.map((p, i) => (
                <tr key={p.id} className={i > 0 ? "border-t border-[var(--border)]" : ""}>
                  <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                    <code className="text-xs bg-[var(--surface-bg)] px-1.5 py-0.5 rounded">{p.dataCategory}</code>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">{p.retentionDays}</td>
                  <td className="px-4 py-3 text-[var(--text-muted)]">{p.legalHold ? "Yes" : "No"}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(p.id)}
                      disabled={deleting === p.id}
                      className="text-[var(--text-muted)] hover:text-red-600 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add policy form */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 space-y-4 max-w-sm">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">Add / Update Policy</h3>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--text-muted)]">Data Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          >
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--text-muted)]">Retention Days</label>
          <input
            type="number"
            min={1}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}
        <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Save Policy"}</Button>
      </form>
    </div>
  );
}
