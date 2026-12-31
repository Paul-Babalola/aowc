"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";

const CATEGORIES = ["Travel", "Software", "Equipment", "Training", "Other"];
const CURRENCIES = ["USD", "EUR", "GBP", "NGN"];

interface Project {
  id: string;
  name: string;
}

interface Props {
  onCancel: () => void;
}

export function ExpenseForm({ onCancel }: Props) {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [form, setForm] = useState({
    title: "",
    amount: "",
    currency: "USD",
    category: "Travel",
    description: "",
    projectId: "",
    receiptUrl: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => setProjects(Array.isArray(d.projects) ? d.projects : d))
      .catch(() => {});
  }, []);

  async function submit(submitImmediately: boolean) {
    if (!form.title || !form.amount) {
      setError("Title and amount are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          amount: parseFloat(form.amount),
          currency: form.currency,
          category: form.category,
          description: form.description || null,
          projectId: form.projectId || null,
          receiptUrl: form.receiptUrl || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error?.message ?? "Failed to create expense");
        return;
      }
      const created = await res.json();
      if (submitImmediately) {
        await fetch(`/api/expenses/${created.id}/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "submit" }),
        });
      }
      router.refresh();
      onCancel();
    } finally {
      setSaving(false);
    }
  }

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white p-5 space-y-4">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">New Expense Request</h3>

      {error && <p className="text-sm text-[var(--status-danger)]">{error}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Title *</label>
          <Input placeholder="e.g. Conference travel to Lagos" {...field("title")} />
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Amount *</label>
          <Input type="number" placeholder="0.00" min="0" step="0.01" {...field("amount")} />
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Currency</label>
          <select
            className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
            {...field("currency")}
          >
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Category</label>
          <select
            className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
            {...field("category")}
          >
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Project (optional)</label>
          <select
            className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
            {...field("projectId")}
          >
            <option value="">— None —</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="col-span-2">
          <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Description</label>
          <textarea
            className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none"
            rows={2}
            placeholder="Describe the purpose of this expense…"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </div>
        <div className="col-span-2">
          <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Receipt URL (optional)</label>
          <Input placeholder="https://…" {...field("receiptUrl")} />
        </div>
      </div>

      <div className="flex gap-2 justify-end pt-1">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button variant="outline" size="sm" onClick={() => submit(false)} disabled={saving}>
          {saving ? "Saving…" : "Save as Draft"}
        </Button>
        <Button size="sm" onClick={() => submit(true)} disabled={saving}>
          {saving ? "Submitting…" : "Submit"}
        </Button>
      </div>
    </div>
  );
}
