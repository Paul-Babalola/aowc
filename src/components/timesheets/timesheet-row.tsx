"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";

interface TimesheetRowProps {
  id: string;
  memberName: string | null;
  weekStart: string;
  status: string;
  totalHours: number;
}

const statusVariant: Record<string, "default" | "muted" | "outline"> = {
  DRAFT: "muted",
  SUBMITTED: "default",
  APPROVED: "default",
  REJECTED: "outline",
};

export function TimesheetRow({ id, memberName, weekStart, status, totalHours }: TimesheetRowProps) {
  const week = new Date(weekStart).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <tr className="border-b border-[var(--border)] hover:bg-[var(--surface-bg)] transition-colors">
      <td className="py-3 px-3">
        <Link href={`/timesheets/${id}`} className="font-medium text-[var(--brand-primary)] hover:underline text-sm">
          Week of {week}
        </Link>
      </td>
      <td className="py-3 px-3 text-sm text-[var(--text-muted)]">{memberName ?? "—"}</td>
      <td className="py-3 px-3">
        <Badge variant={statusVariant[status] ?? "muted"}>{status}</Badge>
      </td>
      <td className="py-3 px-3 text-sm text-right">{totalHours.toFixed(1)}h</td>
    </tr>
  );
}
