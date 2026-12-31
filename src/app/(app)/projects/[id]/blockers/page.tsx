"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Plus, X, AlertTriangle } from "lucide-react";
import { ProjectHeader } from "@/components/projects/project-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface Blocker {
  id: string;
  title: string;
  description: string | null;
  impact: string | null;
  status: string;
  dueDate: string | null;
  resolvedAt: string | null;
  resolution: string | null;
  createdAt: string;
}

interface Task { id: string; title: string }
interface Project { id: string; name: string; status: string; health: string; progress: number }

function statusVariant(s: string): "danger" | "warning" | "success" | "muted" | "info" {
  if (s === "OPEN") return "danger";
  if (s === "IN_PROGRESS") return "warning";
  if (s === "ESCALATED") return "info";
  if (s === "RESOLVED") return "success";
  return "muted";
}

function fmt(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function ProjectBlockersPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [blockers, setBlockers] = useState<Blocker[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);

  const [form, setForm] = useState({ title: "", taskId: "", description: "", impact: "", dueDate: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, blockersRes, tasksRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/blockers`),
        fetch(`/api/projects/${id}/tasks`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (blockersRes.ok) setBlockers(await blockersRes.json());
      if (tasksRes.ok) setTasks(await tasksRes.json());
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    setFormError(null);
    const res = await fetch(`/api/projects/${id}/blockers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title.trim(),
        taskId: form.taskId || null,
        description: form.description || null,
        impact: form.impact || null,
        dueDate: form.dueDate || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      const b = await res.json();
      setBlockers((prev) => [b, ...prev]);
      setShowForm(false);
      setForm({ title: "", taskId: "", description: "", impact: "", dueDate: "" });
    } else {
      const data = await res.json();
      setFormError(data.error ?? "Failed to create blocker");
    }
  }

  async function handleResolve(blockerId: string) {
    setResolving(blockerId);
    const res = await fetch(`/api/projects/${id}/blockers/${blockerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "RESOLVED" }),
    });
    setResolving(null);
    if (res.ok) {
      const updated = await res.json();
      setBlockers((prev) => prev.map((b) => (b.id === blockerId ? { ...b, ...updated } : b)));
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

  const open = blockers.filter((b) => b.status !== "RESOLVED" && b.status !== "CANCELLED");
  const resolved = blockers.filter((b) => b.status === "RESOLVED" || b.status === "CANCELLED");

  return (
    <div className="space-y-5">
      <ProjectHeader
        id={id}
        name={project.name}
        status={project.status}
        health={project.health}
        progress={project.progress}
        activeTab="blockers"
      />

      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-muted)]">
          {open.length} open · {resolved.length} resolved
        </span>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Report Blocker
        </Button>
      </div>

      {open.length === 0 && resolved.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <AlertTriangle className="h-8 w-8 text-[var(--text-muted)] mb-3" />
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No blockers</p>
          <p className="text-sm text-[var(--text-muted)]">Report one when something is preventing progress.</p>
        </div>
      ) : (
        <>
          {open.length > 0 && (
            <div className="card overflow-hidden">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th style={{ width: 120 }}>Status</th>
                    <th style={{ width: 140 }}>Due</th>
                    <th style={{ width: 100 }} />
                  </tr>
                </thead>
                <tbody>
                  {open.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <p className="font-medium text-[var(--text-primary)]">{b.title}</p>
                        {b.description && <p className="text-xs text-[var(--text-muted)] mt-0.5">{b.description}</p>}
                        {b.impact && <p className="text-xs text-[var(--status-warning)] mt-0.5">Impact: {b.impact}</p>}
                      </td>
                      <td><Badge variant={statusVariant(b.status)}>{b.status.replace("_", " ")}</Badge></td>
                      <td className="text-sm text-[var(--text-muted)]">{fmt(b.dueDate)}</td>
                      <td>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={resolving === b.id}
                          onClick={() => handleResolve(b.id)}
                        >
                          {resolving === b.id ? "…" : "Resolve"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {resolved.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)] mb-2 uppercase tracking-wide">Resolved</p>
              <div className="card overflow-hidden">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th style={{ width: 120 }}>Status</th>
                      <th style={{ width: 140 }}>Resolved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resolved.map((b) => (
                      <tr key={b.id} style={{ opacity: 0.6 }}>
                        <td>
                          <p className="font-medium text-[var(--text-primary)] line-through">{b.title}</p>
                          {b.resolution && <p className="text-xs text-[var(--text-muted)] mt-0.5 no-underline" style={{ textDecoration: "none" }}>{b.resolution}</p>}
                        </td>
                        <td><Badge variant={statusVariant(b.status)}>{b.status}</Badge></td>
                        <td className="text-sm text-[var(--text-muted)]">{fmt(b.resolvedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Report Blocker</h2>
              <button onClick={() => setShowForm(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Title *</label>
                <Input autoFocus value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="What is blocking progress?" required />
              </div>
              {tasks.length > 0 && (
                <div>
                  <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Related task (optional)</label>
                  <select
                    value={form.taskId}
                    onChange={(e) => setForm((f) => ({ ...f, taskId: e.target.value }))}
                    className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="">No specific task</option>
                    {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={2}
                  placeholder="Describe the blocker in detail…"
                  className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Impact</label>
                <Input value={form.impact} onChange={(e) => setForm((f) => ({ ...f, impact: e.target.value }))} placeholder="What is affected?" />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Deadline</label>
                <Input type="date" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} />
              </div>
              {formError && <p className="text-xs text-[var(--status-danger)]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving || !form.title.trim()}>
                  {saving ? "Reporting…" : "Report Blocker"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
