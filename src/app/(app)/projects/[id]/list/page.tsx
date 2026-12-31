"use client";

import { useState, useEffect, useTransition } from "react";
import { useParams } from "next/navigation";
import { Plus, Sparkles, X } from "lucide-react";
import { ProjectHeader } from "@/components/projects/project-header";
import { TaskRow } from "@/components/projects/task-row";
import { TaskForm } from "@/components/projects/task-form";
import { Button } from "@/components/ui/button";
import type { TaskRowData } from "@/components/projects/task-row";

interface Project {
  id: string;
  name: string;
  status: string;
  health: string;
  progress: number;
}

export default function ProjectListPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<TaskRowData[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [, startTransition] = useTransition();
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  async function summarizeWithAi() {
    setAiLoading(true);
    try {
      const r = await fetch("/api/ai/summarize-project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: id }),
      });
      const data = await r.json();
      if (r.ok) setAiSummary(data.summary);
    } finally {
      setAiLoading(false);
    }
  }

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, tasksRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/tasks`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (tasksRes.ok) setTasks(await tasksRes.json());
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleStatusChange(taskId: string, newStatus: string) {
    startTransition(async () => {
      const res = await fetch(`/api/projects/${id}/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        const updated = await res.json();
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updated } : t)));
      }
    });
  }

  function handleTaskCreated(task: unknown) {
    setTasks((prev) => [...prev, task as TaskRowData]);
    setShowForm(false);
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
        activeTab="list"
      />

      {aiSummary && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-bg)] px-4 py-3 flex gap-3">
          <Sparkles className="h-4 w-4 mt-0.5 shrink-0 text-[var(--brand-primary)]" />
          <p className="text-sm text-[var(--text-primary)] flex-1">{aiSummary}</p>
          <button onClick={() => setAiSummary(null)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-muted)]">{tasks.length} task{tasks.length !== 1 ? "s" : ""}</span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={summarizeWithAi} disabled={aiLoading}>
            <Sparkles className="h-4 w-4 mr-1" />
            {aiLoading ? "Summarizing…" : "AI Summary"}
          </Button>
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Add Task
          </Button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 32 }} />
              <th>Task</th>
              <th style={{ width: 140 }}>Status</th>
              <th style={{ width: 120 }}>Priority</th>
              <th style={{ width: 180 }}>Owner</th>
              <th style={{ width: 100, textAlign: "right" }}>Due</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "48px 16px", color: "var(--text-muted)" }}>
                  No tasks yet — click &ldquo;Add Task&rdquo; to create the first one.
                </td>
              </tr>
            ) : (
              tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  projectId={id}
                  onStatusChange={handleStatusChange}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <TaskForm
          projectId={id}
          onSuccess={handleTaskCreated}
          onCancel={() => setShowForm(false)}
        />
      )}
    </div>
  );
}
