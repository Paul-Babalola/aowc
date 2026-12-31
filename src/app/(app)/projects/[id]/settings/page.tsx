"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ProjectHeader } from "@/components/projects/project-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Project {
  id: string;
  name: string;
  description: string | null;
  status: string;
  health: string;
  progress: number;
  startDate: string | null;
  targetDate: string | null;
  estimatedBudget: number | null;
}

const STATUS_OPTIONS = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED"] as const;
const HEALTH_OPTIONS = ["ON_TRACK", "AT_RISK", "OFF_TRACK"] as const;

function fmt(val: string) {
  return val.charAt(0) + val.slice(1).toLowerCase().replace(/_/g, " ");
}

function toDateInput(iso: string | null) {
  return iso ? iso.slice(0, 10) : "";
}

export default function ProjectSettingsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Closure state
  const [closureChecks, setClosureChecks] = useState({
    tasksReviewed: false,
    deliverablesVerified: false,
    stakeholdersNotified: false,
    docsHandedOver: false,
  });
  const [lessonsLearned, setLessonsLearned] = useState("");
  const [closing, setClosing] = useState(false);
  const [closureError, setClosureError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [health, setHealth] = useState("ON_TRACK");
  const [progress, setProgress] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [budget, setBudget] = useState("");

  useEffect(() => {
    fetch(`/api/projects/${id}`)
      .then((r) => r.json())
      .then((p: Project) => {
        setProject(p);
        setName(p.name);
        setDescription(p.description ?? "");
        setStatus(p.status);
        setHealth(p.health);
        setProgress(p.progress);
        setStartDate(toDateInput(p.startDate));
        setTargetDate(toDateInput(p.targetDate));
        setBudget(p.estimatedBudget != null ? String(p.estimatedBudget) : "");
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description: description || null,
        status,
        health,
        progress: Number(progress),
        startDate: startDate ? new Date(startDate).toISOString() : null,
        targetDate: targetDate ? new Date(targetDate).toISOString() : null,
        estimatedBudget: budget ? Number(budget) : null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      const updated = await res.json();
      setProject(updated);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } else {
      setError("Failed to save changes.");
    }
  }

  async function handleDelete() {
    setDeleting(true);
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    setDeleting(false);
    if (res.ok) {
      router.push("/projects");
    } else {
      setError("Failed to delete project.");
      setConfirmDelete(false);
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

  if (!project) {
    return <p className="text-sm text-[var(--text-muted)]">Project not found.</p>;
  }

  return (
    <div className="space-y-5">
      <ProjectHeader
        id={id}
        name={project.name}
        status={project.status}
        health={project.health}
        progress={project.progress}
        activeTab={undefined}
      />

      <form onSubmit={handleSave} className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Project name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="What is this project about?"
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{fmt(s)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Health</label>
                <select
                  value={health}
                  onChange={(e) => setHealth(e.target.value)}
                  className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)]"
                >
                  {HEALTH_OPTIONS.map((h) => (
                    <option key={h} value={h}>{fmt(h)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">
                Progress — {progress}%
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full accent-[var(--brand-primary)]"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Dates &amp; Budget</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Start date</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Target date</label>
                <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Estimated budget</label>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </CardContent>
        </Card>

        {error && <p className="text-xs text-[var(--status-danger)]">{error}</p>}
        {success && <p className="text-xs text-[var(--status-success)]">Changes saved.</p>}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.push(`/projects/${id}/list`)}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !name.trim()}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>

      {/* Closure flow — only shown when project is not already closed */}
      {project.status !== "COMPLETED" && project.status !== "CANCELLED" && (
        <Card>
          <CardHeader>
            <CardTitle>Project closure</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-[var(--text-muted)]">
              Complete the closure checklist before formally closing this project.
            </p>
            <div className="space-y-2.5">
              {(
                [
                  { key: "tasksReviewed",         label: "All outstanding tasks reviewed and resolved or transferred" },
                  { key: "deliverablesVerified",   label: "Deliverables verified and accepted by stakeholders" },
                  { key: "stakeholdersNotified",   label: "Stakeholders notified of project completion" },
                  { key: "docsHandedOver",         label: "Documentation and handover notes completed" },
                ] as { key: keyof typeof closureChecks; label: string }[]
              ).map(({ key, label }) => (
                <label key={key} className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={closureChecks[key]}
                    onChange={(e) => setClosureChecks((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="mt-0.5 accent-[var(--brand-primary)]"
                  />
                  <span className="text-sm text-[var(--text-secondary)]">{label}</span>
                </label>
              ))}
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Lessons learned (optional)</label>
              <textarea
                value={lessonsLearned}
                onChange={(e) => setLessonsLearned(e.target.value)}
                rows={3}
                placeholder="What went well? What would you do differently?"
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)]"
              />
            </div>
            {closureError && <p className="text-xs text-[var(--status-danger)]">{closureError}</p>}
            <Button
              size="sm"
              disabled={closing || !Object.values(closureChecks).every(Boolean)}
              onClick={async () => {
                setClosing(true);
                setClosureError(null);
                const res = await fetch(`/api/projects/${id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ status: "COMPLETED", healthNote: lessonsLearned || null }),
                });
                setClosing(false);
                if (res.ok) {
                  const updated = await res.json();
                  setProject(updated);
                  setStatus("COMPLETED");
                } else {
                  setClosureError("Failed to close project.");
                }
              }}
            >
              {closing ? "Closing…" : "Formally close project"}
            </Button>
            {!Object.values(closureChecks).every(Boolean) && (
              <p className="text-xs text-[var(--text-muted)]">Complete all checklist items to enable closure.</p>
            )}
          </CardContent>
        </Card>
      )}

      {project.status === "COMPLETED" && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-medium text-[var(--status-success)]">Project formally closed.</p>
            {project.description && <p className="text-xs text-[var(--text-muted)] mt-1">{project.description}</p>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-[var(--status-danger)]">Danger zone</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-[var(--text-muted)]">
            Deleting this project permanently removes all tasks, milestones, and blockers.
          </p>
          {!confirmDelete ? (
            <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
              Delete project
            </Button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[var(--status-danger)]">Are you sure?</span>
              <Button variant="destructive" size="sm" disabled={deleting} onClick={handleDelete}>
                {deleting ? "Deleting…" : "Yes, delete"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
