"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { TaskCard } from "./task-card";
import { Button } from "@/components/ui/button";
import type { TaskRowData } from "./task-row";

export const DEFAULT_COLUMNS: { key: string; label: string }[] = [
  { key: "backlog",     label: "Backlog" },
  { key: "todo",        label: "To Do" },
  { key: "in_progress", label: "In Progress" },
  { key: "in_review",   label: "In Review" },
  { key: "done",        label: "Done" },
];

interface KanbanBoardProps {
  tasks: TaskRowData[];
  projectId: string;
  columns?: { key: string; label: string }[];
  onTaskMove?: (taskId: string, newStatus: string) => Promise<void>;
  onAddTask?: (status: string) => void;
}

export function KanbanBoard({ tasks, projectId: _projectId, columns = DEFAULT_COLUMNS, onTaskMove, onAddTask }: KanbanBoardProps) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);

  const byStatus: Record<string, TaskRowData[]> = {};
  for (const col of columns) byStatus[col.key] = [];
  for (const task of tasks) {
    const col = task.status.toLowerCase().replace(/ /g, "_");
    const target = byStatus[col] ? col : (columns[0]?.key ?? "backlog");
    byStatus[target]?.push(task);
  }

  async function handleDrop(colKey: string) {
    if (!dragging || dragging === colKey) return;
    await onTaskMove?.(dragging, colKey);
    setDragging(null);
    setDragOver(null);
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-4 min-h-[60vh]">
      {columns.map((col) => (
        <div
          key={col.key}
          className={[
            "flex flex-col gap-2 w-64 shrink-0 rounded-xl p-3 transition-colors",
            dragOver === col.key ? "bg-[var(--brand-primary)]/5 ring-2 ring-[var(--brand-primary)]/20" : "bg-[var(--surface-bg)]",
          ].join(" ")}
          onDragOver={(e) => { e.preventDefault(); setDragOver(col.key); }}
          onDragLeave={() => setDragOver(null)}
          onDrop={() => handleDrop(col.key)}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">
              {col.label}
            </span>
            <span className="text-xs text-[var(--text-muted)] bg-white rounded-full px-1.5 py-0.5 border border-[var(--border)]">
              {byStatus[col.key].length}
            </span>
          </div>

          <div className="flex flex-col gap-2 flex-1">
            {byStatus[col.key].map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onDragStart={(id) => setDragging(id)}
              />
            ))}
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-[var(--text-muted)] hover:text-[var(--text-primary)] mt-1"
            onClick={() => onAddTask?.(col.key)}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add task
          </Button>
        </div>
      ))}
    </div>
  );
}
