"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";

interface InstanceRowProps {
  id: string;
  title: string | null;
  definitionName: string;
  status: string;
  triggerType: string;
  startedAt: string;
  completedAt?: string | null;
  exceptionCount: number;
}

const statusVariant: Record<string, "default" | "warning" | "outline" | "danger"> = {
  RUNNING: "default",
  PAUSED: "warning",
  WAITING_APPROVAL: "warning",
  COMPLETED: "outline",
  CANCELLED: "outline",
  FAILED: "danger",
};

const statusColors: Record<string, string> = {
  RUNNING: "text-[var(--status-success)]",
  PAUSED: "text-[var(--status-warning)]",
  WAITING_APPROVAL: "text-[var(--status-info)]",
  COMPLETED: "text-[var(--text-muted)]",
  CANCELLED: "text-[var(--text-muted)]",
  FAILED: "text-[var(--status-danger)]",
};

export function InstanceRow({
  id,
  title,
  definitionName,
  status,
  triggerType,
  startedAt,
  completedAt,
  exceptionCount,
}: InstanceRowProps) {
  const started = new Date(startedAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <tr className="border-b border-[var(--border)] hover:bg-[var(--surface-bg)] transition-colors">
      <td className="py-3 px-4">
        <Link href={`/workflows/instances/${id}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)]">
          {title ?? definitionName}
        </Link>
        <div className="text-xs text-[var(--text-muted)] mt-0.5">{definitionName}</div>
      </td>
      <td className="py-3 px-4">
        <Badge variant={statusVariant[status]}>
          <span className={statusColors[status]}>{status.replace("_", " ")}</span>
        </Badge>
      </td>
      <td className="py-3 px-4 text-sm text-[var(--text-muted)]">{triggerType}</td>
      <td className="py-3 px-4 text-sm text-[var(--text-muted)]">{started}</td>
      <td className="py-3 px-4 text-sm text-[var(--text-muted)]">
        {completedAt
          ? new Date(completedAt).toLocaleString("en-GB", { day: "numeric", month: "short" })
          : "—"}
      </td>
      <td className="py-3 px-4 text-sm">
        {exceptionCount > 0 ? (
          <span className="text-[var(--status-danger)] font-medium">{exceptionCount}</span>
        ) : (
          <span className="text-[var(--text-muted)]">0</span>
        )}
      </td>
    </tr>
  );
}
