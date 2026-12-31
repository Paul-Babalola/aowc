"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Plus } from "lucide-react";
import { ProjectHeader } from "@/components/projects/project-header";
import { KanbanBoard, DEFAULT_COLUMNS } from "@/components/projects/kanban-board";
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

interface StatusColumn {
  key: string;
  label: string;
}

export default function ProjectBoardPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<TaskRowData[]>([]);
  const [columns, setColumns] = useState<StatusColumn[]>(DEFAULT_COLUMNS);
  const [showForm, setShowForm] = useState(false);
  const [defaultStatus, setDefaultStatus] = useState(DEFAULT_COLUMNS[0].key);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, tasksRes, statusRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/tasks`),
        fetch("/api/settings/task-statuses"),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (tasksRes.ok) setTasks(await tasksRes.json());
      if (statusRes.ok) {
        const data = await statusRes.json();
        if (Array.isArray(data.statuses) && data.statuses.length > 0) {
          setColumns(data.statuses);
          setDefaultStatus(data.statuses[0].key);
        }
      }
      setLoading(false);
    }
    load();
  }, [id]);

  async function handleTaskMove(taskId: string, newStatus: string) {
    const res = await fetch(`/api/projects/${id}/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      const updated = await res.json();
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updated } : t)));
    }
  }

  function handleAddTask(status: string) {
    setDefaultStatus(status);
    setShowForm(true);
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

  if (!project) return <p className="text-sm text-[var(--text-muted)]">Project not found.</p>;

  return (
    <div className="space-y-5">
      <ProjectHeader
        id={id}
        name={project.name}
        status={project.status}
        health={project.health}
        progress={project.progress}
        activeTab="board"
      />

      <div className="flex justify-end">
        <Button size="sm" onClick={() => { setDefaultStatus(columns[0]?.key ?? "backlog"); setShowForm(true); }}>
          <Plus className="h-4 w-4 mr-1" />
          Add Task
        </Button>
      </div>

      <KanbanBoard
        tasks={tasks}
        projectId={id}
        columns={columns}
        onTaskMove={handleTaskMove}
        onAddTask={handleAddTask}
      />

      {showForm && (
        <TaskForm
          projectId={id}
          defaultStatus={defaultStatus}
          onSuccess={handleTaskCreated}
          onCancel={() => setShowForm(false)}
        />
      )}
    </div>
  );
}
