"use client";

import { useState, useEffect, useTransition } from "react";
import { useParams } from "next/navigation";
import { Plus } from "lucide-react";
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

      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-muted)]">{tasks.length} task{tasks.length !== 1 ? "s" : ""}</span>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Add Task
        </Button>
      </div>

      <div className="rounded-xl border border-[var(--border)] overflow-hidden bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-bg)]">
              <th className="w-6" />
              <th className="py-2.5 pr-4 pl-1 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Task</th>
              <th className="py-2.5 pr-4 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Status</th>
              <th className="py-2.5 pr-4 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Priority</th>
              <th className="py-2.5 pr-4 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Owner</th>
              <th className="py-2.5 pr-2 text-right text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Due</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-sm text-[var(--text-muted)]">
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
