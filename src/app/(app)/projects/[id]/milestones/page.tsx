"use client";

import { useState, useEffect, useTransition } from "react";
import { useParams } from "next/navigation";
import { Plus, CheckCircle2, Circle, Clock, XCircle } from "lucide-react";
import { ProjectHeader } from "@/components/projects/project-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface Project {
  id: string;
  name: string;
  status: string;
  health: string;
  progress: number;
}

interface Milestone {
  id: string;
  title: string;
  description?: string | null;
  dueDate?: Date | string | null;
  status: string;
  _count?: { tasks: number };
}

function milestoneIcon(status: string) {
  if (status === "COMPLETED")  return <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" />;
  if (status === "IN_PROGRESS") return <Clock className="h-4 w-4 text-[var(--status-info)]" />;
  if (status === "MISSED")     return <XCircle className="h-4 w-4 text-[var(--status-danger)]" />;
  return <Circle className="h-4 w-4 text-[var(--text-muted)]" />;
}

function milestoneVariant(s: string): "success" | "info" | "danger" | "muted" {
  if (s === "COMPLETED")  return "success";
  if (s === "IN_PROGRESS") return "info";
  if (s === "MISSED")     return "danger";
  return "muted";
}

function milestoneLabel(s: string) {
  return s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ");
}

export default function MilestonesPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, msRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/milestones`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (msRes.ok) setMilestones(await msRes.json());
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setFormError(null);
      const res = await fetch(`/api/projects/${id}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        }),
      });
      if (!res.ok) {
        setFormError("Failed to create milestone");
        return;
      }
      const ms = await res.json();
      setMilestones((prev) => [...prev, ms]);
      setTitle("");
      setDueDate("");
      setShowForm(false);
    });
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
        <div className="h-48 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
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
        activeTab="milestones"
      />

      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-muted)]">{milestones.length} milestone{milestones.length !== 1 ? "s" : ""}</span>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Add Milestone
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="rounded-xl border border-[var(--border)] bg-white p-4 space-y-3">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">New milestone</h3>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="text-xs text-[var(--text-muted)] mb-1 block">Title *</label>
              <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Milestone title" required />
            </div>
            <div>
              <label className="text-xs text-[var(--text-muted)] mb-1 block">Due date</label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          {formError && <p className="text-xs text-[var(--status-danger)]">{formError}</p>}
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={isPending || !title.trim()}>
              {isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {milestones.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[var(--text-muted)]">No milestones yet.</p>
          </div>
        ) : (
          milestones.map((ms) => {
            const due = ms.dueDate ? new Date(ms.dueDate) : null;
            const isOverdue = due && due < new Date() && ms.status !== "COMPLETED";
            return (
              <div key={ms.id} className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-white p-4">
                <div className="mt-0.5">{milestoneIcon(ms.status)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm text-[var(--text-primary)]">{ms.title}</span>
                    <Badge variant={milestoneVariant(ms.status)}>{milestoneLabel(ms.status)}</Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-[var(--text-muted)]">
                    {due && (
                      <span className={isOverdue ? "text-[var(--status-danger)]" : ""}>
                        Due {due.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </span>
                    )}
                    {ms._count?.tasks != null && (
                      <span>{ms._count.tasks} task{ms._count.tasks !== 1 ? "s" : ""}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
