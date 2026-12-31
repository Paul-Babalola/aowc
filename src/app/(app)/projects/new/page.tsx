"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Copy, PenLine, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AiSuggestion {
  name?: string;
  milestones: string[];
  tasks: string[];
  risks?: string[];
}

interface TemplateProject {
  id: string;
  name: string;
  description: string | null;
  status: string;
}

export default function NewProjectPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"scratch" | "template" | null>(null);
  const [templates, setTemplates] = useState<TemplateProject[]>([]);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<AiSuggestion | null>(null);

  useEffect(() => {
    fetch("/api/projects?templates=true")
      .then((r) => r.json())
      .then((data) => setTemplates(Array.isArray(data) ? data.slice(0, 20) : []))
      .catch(() => {});
  }, []);

  const [form, setForm] = useState({
    name: "",
    description: "",
    status: "PLANNING",
    startDate: "",
    targetDate: "",
    estimatedBudget: "",
    currency: "USD",
  });

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function draftWithAi() {
    if (!form.name.trim()) return;
    setAiDrafting(true);
    setAiSuggestion(null);
    try {
      const description = form.description.trim() || form.name.trim();
      const res = await fetch("/api/ai/draft-project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiSuggestion({ name: data.name, tasks: data.tasks ?? [], milestones: data.milestones ?? [], risks: data.risks });
        if (data.name && !form.name.trim()) setForm((f) => ({ ...f, name: data.name }));
      }
    } finally {
      setAiDrafting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      try {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
            description: form.description || null,
            status: form.status,
            startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
            targetDate: form.targetDate ? new Date(form.targetDate).toISOString() : null,
            estimatedBudget: form.estimatedBudget ? parseFloat(form.estimatedBudget) : null,
            currency: form.currency,
            templateId: templateId || null,
            isTemplate: saveAsTemplate,
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          setError(data.error?.message ?? "Failed to create project");
          return;
        }
        const project = await res.json();
        router.push(`/projects/${project.id}/list`);
      } catch {
        setError("Network error — please try again");
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link href="/projects" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">New Project</h1>
      </div>

      {/* Creation mode picker */}
      {mode === null && (
        <div className="grid grid-cols-2 gap-4 max-w-xl">
          <button
            onClick={() => setMode("scratch")}
            className="card p-5 text-left hover:shadow-sm transition-shadow cursor-pointer"
          >
            <PenLine className="h-6 w-6 text-[var(--brand-primary)] mb-3" />
            <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">From scratch</p>
            <p className="text-xs text-[var(--text-muted)]">Start with a blank project and define everything yourself</p>
          </button>
          <button
            onClick={() => setMode("template")}
            className="card p-5 text-left hover:shadow-sm transition-shadow cursor-pointer"
          >
            <Copy className="h-6 w-6 text-[var(--brand-primary)] mb-3" />
            <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">Use a template</p>
            <p className="text-xs text-[var(--text-muted)]">Copy structure, tasks and settings from an existing project</p>
          </button>
        </div>
      )}

      {/* Template picker */}
      {mode === "template" && !templateId && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Choose a template</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setMode(null)}>Back</Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {templates.length === 0 ? (
              <p className="p-4 text-sm text-[var(--text-muted)]">No templates found. Mark a project as a template from its settings page to make it available here.</p>
            ) : (
              <table className="data-table">
                <thead><tr><th>Project</th><th style={{ width: 120 }}>Status</th><th style={{ width: 80 }} /></tr></thead>
                <tbody>
                  {templates.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{t.name}</p>
                        {t.description && <p className="text-xs text-[var(--text-muted)] line-clamp-1">{t.description}</p>}
                      </td>
                      <td><span className="text-xs text-[var(--text-muted)]">{t.status.charAt(0) + t.status.slice(1).toLowerCase()}</span></td>
                      <td>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTemplateId(t.id);
                            setForm((f) => ({ ...f, name: `${t.name} (copy)`, description: t.description ?? "" }));
                          }}
                        >
                          Use
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {(mode === "scratch" || templateId) && <Card>
        <CardHeader>
          <CardTitle>Project details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Name *</label>
              <Input
                autoFocus
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Q1 Product Launch"
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="What is this project about?"
                rows={3}
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
              />
              {form.name.trim() && (
                <div className="mt-2">
                  <Button type="button" variant="outline" size="sm" disabled={aiDrafting} onClick={draftWithAi}>
                    <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    {aiDrafting ? "Drafting…" : "AI Draft"}
                  </Button>
                </div>
              )}
            </div>

            {aiSuggestion && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-bg)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wide">AI Suggestions</p>
                  <button onClick={() => setAiSuggestion(null)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {aiSuggestion.milestones.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)] mb-1">Milestones</p>
                    <ul className="space-y-1">
                      {aiSuggestion.milestones.map((m, i) => (
                        <li key={i} className="text-xs text-[var(--text-primary)] flex gap-2">
                          <span className="text-[var(--brand-accent)] font-bold">•</span>{m}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiSuggestion.tasks.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)] mb-1">Tasks</p>
                    <ul className="space-y-1">
                      {aiSuggestion.tasks.map((t, i) => (
                        <li key={i} className="text-xs text-[var(--text-primary)] flex gap-2">
                          <span className="text-[var(--brand-accent)] font-bold">•</span>{t}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiSuggestion.risks && aiSuggestion.risks.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)] mb-1">Risks</p>
                    <ul className="space-y-1">
                      {aiSuggestion.risks.map((r, i) => (
                        <li key={i} className="text-xs text-[var(--text-primary)] flex gap-2">
                          <span className="text-amber-500 font-bold">•</span>{r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-xs text-[var(--text-muted)]">These are suggestions only — create them manually or save as template after project creation.</p>
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
                className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]"
              >
                {["PLANNING", "ACTIVE", "ON_HOLD"].map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Start date</label>
                <Input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Target date</label>
                <Input type="date" value={form.targetDate} onChange={(e) => set("targetDate", e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Estimated budget</label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.estimatedBudget}
                  onChange={(e) => set("estimatedBudget", e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Currency</label>
                <select
                  value={form.currency}
                  onChange={(e) => set("currency", e.target.value)}
                  className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]"
                >
                  {["USD", "EUR", "GBP", "NGN", "CAD", "AUD"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="saveAsTemplate"
                checked={saveAsTemplate}
                onChange={(e) => setSaveAsTemplate(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border)] accent-[var(--brand-primary)]"
              />
              <label htmlFor="saveAsTemplate" className="text-sm text-[var(--text-muted)] cursor-pointer select-none">
                Save as template (others can copy this project structure)
              </label>
            </div>

            {error && <p className="text-xs text-[var(--status-danger)]">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => router.push("/projects")}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || !form.name.trim()}>
                {isPending ? "Creating…" : "Create Project"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>}
    </div>
  );
}
