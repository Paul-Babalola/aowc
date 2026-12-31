"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Plus, X } from "lucide-react";
import { ProjectHeader } from "@/components/projects/project-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

interface BudgetEntry {
  id: string;
  category: string;
  description: string | null;
  amount: number;
  type: string;
  date: string;
}

interface Project {
  id: string;
  name: string;
  status: string;
  health: string;
  progress: number;
  estimatedBudget: number | null;
  currency: string | null;
}

const CATEGORIES = ["PERSONNEL", "EQUIPMENT", "SOFTWARE", "TRAVEL", "SERVICES", "OTHER"] as const;

function fmtAmount(n: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function ProjectBudgetPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [entries, setEntries] = useState<BudgetEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({ description: "", amount: "", category: "SERVICES", type: "SPENT", date: new Date().toISOString().slice(0, 10) });

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, budgetRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/budget`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (budgetRes.ok) {
        const data = await budgetRes.json();
        setEntries(data.entries ?? []);
      }
      setLoading(false);
    }
    load();
  }, [id]);

  const totalSpent = entries.filter((e) => e.type === "SPENT").reduce((s, e) => s + Number(e.amount), 0);
  const totalCommitted = entries.filter((e) => e.type === "COMMITTED").reduce((s, e) => s + Number(e.amount), 0);
  const estimated = project?.estimatedBudget ? Number(project.estimatedBudget) : null;
  const remaining = estimated != null ? estimated - totalSpent - totalCommitted : null;
  const currency = project?.currency ?? "USD";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.amount) return;
    setSaving(true);
    setFormError(null);
    const res = await fetch(`/api/projects/${id}/budget`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount) }),
    });
    setSaving(false);
    if (res.ok) {
      const entry = await res.json();
      setEntries((prev) => [entry, ...prev]);
      setShowForm(false);
      setForm({ description: "", amount: "", category: "SERVICES", type: "SPENT", date: new Date().toISOString().slice(0, 10) });
    } else {
      const data = await res.json();
      setFormError(data.error ?? "Failed to record entry");
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
        <div className="h-64 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
      </div>
    );
  }

  if (!project) return <p className="text-sm text-[var(--text-muted)]">Project not found.</p>;

  return (
    <div className="space-y-5">
      <ProjectHeader
        id={id}
        name={project.name}
        status={project.status}
        health={project.health}
        progress={project.progress}
        activeTab="budget"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Estimated", value: estimated != null ? fmtAmount(estimated, currency) : "—", color: "var(--text-primary)" },
          { label: "Spent / Committed", value: fmtAmount(totalSpent + totalCommitted, currency), color: "var(--status-warning)" },
          { label: "Remaining", value: remaining != null ? fmtAmount(remaining, currency) : "—", color: remaining != null && remaining < 0 ? "var(--status-danger)" : "var(--status-success)" },
        ].map(({ label, value, color }) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-xs text-[var(--text-muted)] mb-1">{label}</p>
              <p className="text-xl font-semibold" style={{ color }}>{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-muted)]">{entries.length} entr{entries.length !== 1 ? "ies" : "y"}</span>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Add Entry
        </Button>
      </div>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 120 }}>Date</th>
              <th>Description</th>
              <th style={{ width: 120 }}>Category</th>
              <th style={{ width: 90 }}>Type</th>
              <th style={{ width: 120, textAlign: "right" }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: "48px 16px", color: "var(--text-muted)" }}>
                  No budget entries yet.
                </td>
              </tr>
            ) : (
              entries.map((e) => (
                <tr key={e.id}>
                  <td className="text-sm text-[var(--text-muted)]">{fmtDate(e.date)}</td>
                  <td className="text-sm text-[var(--text-primary)]">{e.description || "—"}</td>
                  <td><Badge variant="muted">{e.category}</Badge></td>
                  <td><Badge variant={e.type === "SPENT" ? "danger" : "warning"}>{e.type}</Badge></td>
                  <td style={{ textAlign: "right" }} className="font-medium text-sm text-[var(--text-primary)]">
                    {fmtAmount(Number(e.amount), currency)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Add Budget Entry</h2>
              <button onClick={() => setShowForm(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Type</label>
                  <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]">
                    <option value="SPENT">Spent</option>
                    <option value="COMMITTED">Committed</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Category</label>
                  <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase()}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Amount *</label>
                <Input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} placeholder="0.00" required />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Description</label>
                <Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="What was this for?" />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Date</label>
                <Input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              </div>
              {formError && <p className="text-xs text-[var(--status-danger)]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving || !form.amount}>
                  {saving ? "Saving…" : "Add Entry"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
