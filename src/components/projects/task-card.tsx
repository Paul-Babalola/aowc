"use client";

import { Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import type { TaskRowData } from "./task-row";

interface TaskCardProps {
  task: TaskRowData;
  onDragStart?: (taskId: string) => void;
}

function priorityVariant(p: string): "danger" | "warning" | "info" | "muted" {
  if (p === "CRITICAL") return "danger";
  if (p === "HIGH") return "warning";
  if (p === "MEDIUM") return "info";
  return "muted";
}

export function TaskCard({ task, onDragStart }: TaskCardProps) {
  const due = task.dueDate ? new Date(task.dueDate) : null;
  const isOverdue = due && due < new Date() && task.status !== "done";

  return (
    <div
      draggable
      onDragStart={() => onDragStart?.(task.id)}
      className="bg-white border border-[var(--border)] rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing space-y-2"
    >
      <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-2">{task.title}</p>

      <div className="flex items-center gap-2 flex-wrap">
        <Badge variant={priorityVariant(task.priority)} className="text-xs">
          {task.priority.charAt(0) + task.priority.slice(1).toLowerCase()}
        </Badge>
        {task._count?.subtasks ? (
          <span className="text-xs text-[var(--text-muted)]">{task._count.subtasks} sub</span>
        ) : null}
      </div>

      <div className="flex items-center justify-between">
        {task.ownerMember ? (
          <Avatar className="h-5 w-5">
            <AvatarImage src={task.ownerMember.user.avatarUrl ?? undefined} />
            <AvatarFallback className="text-[9px]">
              {initials(task.ownerMember.user.name ?? "?")}
            </AvatarFallback>
          </Avatar>
        ) : (
          <span />
        )}
        {due && (
          <span className={`flex items-center gap-1 text-xs ${isOverdue ? "text-[var(--status-danger)]" : "text-[var(--text-muted)]"}`}>
            <Calendar className="h-3 w-3" />
            {due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}
      </div>
    </div>
  );
}
