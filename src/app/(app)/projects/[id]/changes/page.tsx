"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Plus, X, GitPullRequest } from "lucide-react";
import { ProjectHeader } from "@/components/projects/project-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface ChangeRequest {
  id: string;
  title: string;
  description: string;
  type: string;
  status: string;
  submittedById: string;
  decision: string | null;
  decidedAt: string | null;
  createdAt: string;
}

interface Project { id: string; name: string; status: string; health: string; progress: number }

const CHANGE_TYPES = ["SCOPE", "TIMELINE", "RESOURCE", "BUDGET", "DELIVERABLE"] as const;

function statusVariant(s: string): "info" | "success" | "danger" | "muted" | "warning" {
  if (s === "PENDING") return "info";
  if (s === "IN_REVIEW") return "warning";
  if (s === "APPROVED") return "success";
  if (s === "REJECTED") return "danger";
  return "muted";
}

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function ProjectChangesPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [changes, setChanges] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({ title: "", description: "", type: "SCOPE" });

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, changesRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/changes`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (changesRes.ok) setChanges(await changesRes.json());
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) return;
    setSaving(true);
    setFormError(null);
    const res = await fetch(`/api/projects/${id}/changes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (res.ok) {
      const cr = await res.json();
      setChanges((prev) => [cr, ...prev]);
      setShowForm(false);
      setForm({ title: "", description: "", type: "SCOPE" });
    } else {
      const data = await res.json();
      setFormError(data.error ?? "Failed to submit request");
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
        activeTab="changes"
      />

      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-muted)]">{changes.length} change request{changes.length !== 1 ? "s" : ""}</span>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Request Change
        </Button>
      </div>

      {changes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <GitPullRequest className="h-8 w-8 text-[var(--text-muted)] mb-3" />
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No change requests</p>
          <p className="text-sm text-[var(--text-muted)]">Submit a request when scope, timeline, or resources need to change.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th style={{ width: 120 }}>Type</th>
                <th style={{ width: 120 }}>Status</th>
                <th style={{ width: 140 }}>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((cr) => (
                <tr key={cr.id}>
                  <td>
                    <p className="font-medium text-[var(--text-primary)]">{cr.title}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">{cr.description}</p>
                    {cr.decision && (
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">Decision: {cr.decision}</p>
                    )}
                  </td>
                  <td><Badge variant="muted">{cr.type}</Badge></td>
                  <td><Badge variant={statusVariant(cr.status)}>{cr.status.replace("_", " ")}</Badge></td>
                  <td className="text-sm text-[var(--text-muted)]">{fmt(cr.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Request Change</h2>
              <button onClick={() => setShowForm(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Title *</label>
                <Input autoFocus value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Brief title for this change" required />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Type</label>
                <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]">
                  {CHANGE_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Justification *</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={4}
                  required
                  placeholder="Why is this change needed? What is the impact?"
                  className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
                />
              </div>
              {formError && <p className="text-xs text-[var(--status-danger)]">{formError}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving || !form.title.trim() || !form.description.trim()}>
                  {saving ? "Submitting…" : "Submit Request"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
