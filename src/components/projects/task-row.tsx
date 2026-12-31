"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, GripVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";

export interface TaskRowData {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate?: Date | string | null;
  ownerMember?: { user: { name: string | null; avatarUrl: string | null } } | null;
  _count?: { subtasks: number };
}

function priorityVariant(p: string): "danger" | "warning" | "info" | "muted" {
  if (p === "CRITICAL") return "danger";
  if (p === "HIGH") return "warning";
  if (p === "MEDIUM") return "info";
  return "muted";
}

function statusVariant(s: string): "success" | "info" | "warning" | "muted" | "outline" {
  const lc = s.toLowerCase();
  if (lc === "done" || lc === "completed") return "success";
  if (lc === "in_progress" || lc === "in progress" || lc === "active") return "info";
  if (lc === "in_review" || lc === "in review" || lc === "waiting") return "warning";
  if (lc === "backlog") return "muted";
  return "outline";
}

function formatStatus(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

interface TaskRowProps {
  task: TaskRowData;
  projectId: string;
  onStatusChange?: (taskId: string, newStatus: string) => void;
}

const STATUS_OPTIONS = ["backlog", "todo", "in_progress", "in_review", "done"];

export function TaskRow({ task, projectId, onStatusChange }: TaskRowProps) {
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const due = task.dueDate ? new Date(task.dueDate) : null;
  const isOverdue = due && due < new Date() && task.status !== "done" && task.status !== "completed";

  return (
    <tr className="group border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-bg)] transition-colors">
      <td className="py-2.5 pl-2 w-6">
        <GripVertical className="h-4 w-4 text-[var(--border)] opacity-0 group-hover:opacity-100 cursor-grab" />
      </td>
      <td className="py-2.5 pr-4 pl-1">
        <div className="flex items-center gap-2">
          {task._count?.subtasks ? (
            <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <span className="w-3.5" />
          )}
          <Link
              href={`/projects/${projectId}/tasks/${task.id}`}
              className="font-medium text-sm text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline line-clamp-1 transition-colors"
            >
              {task.title}
            </Link>
        </div>
      </td>
      <td className="py-2.5 pr-4">
        <div className="relative">
          <button
            onClick={() => setShowStatusMenu((v) => !v)}
            className="cursor-pointer"
            aria-label="Change status"
          >
            <Badge variant={statusVariant(task.status)}>{formatStatus(task.status)}</Badge>
          </button>
          {showStatusMenu && (
            <div className="absolute z-10 mt-1 w-36 rounded-lg border border-[var(--border)] bg-white shadow-md py-1">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-[var(--surface-bg)] text-[var(--text-primary)]"
                  onClick={() => {
                    onStatusChange?.(task.id, s);
                    setShowStatusMenu(false);
                  }}
                >
                  {formatStatus(s)}
                </button>
              ))}
            </div>
          )}
        </div>
      </td>
      <td className="py-2.5 pr-4">
        <Badge variant={priorityVariant(task.priority)}>
          {task.priority.charAt(0) + task.priority.slice(1).toLowerCase()}
        </Badge>
      </td>
      <td className="py-2.5 pr-4">
        {task.ownerMember ? (
          <div className="flex items-center gap-1.5">
            <Avatar className="h-6 w-6">
              <AvatarImage src={task.ownerMember.user.avatarUrl ?? undefined} />
              <AvatarFallback className="text-[10px]">
                {initials(task.ownerMember.user.name ?? "?")}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm text-[var(--text-muted)] line-clamp-1 max-w-[120px]">
              {task.ownerMember.user.name ?? "—"}
            </span>
          </div>
        ) : (
          <span className="text-sm text-[var(--text-muted)]">—</span>
        )}
      </td>
      <td className="py-2.5 pr-2 text-right">
        {due ? (
          <span className={`text-xs ${isOverdue ? "text-[var(--status-danger)]" : "text-[var(--text-muted)]"}`}>
            {due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">—</span>
        )}
      </td>
    </tr>
  );
}
