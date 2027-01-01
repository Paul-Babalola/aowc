"use client";
import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface Timesheet {
  id: string;
  weekStart: string;
  status: string;
  totalHours: number;
  memberName: string | null;
}

const statusVariant: Record<string, "default" | "muted" | "outline"> = {
  DRAFT: "muted",
  SUBMITTED: "default",
  APPROVED: "default",
  REJECTED: "outline",
};

export function TimesheetsBulkApprove({ timesheets }: { timesheets: Timesheet[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState(timesheets);

  const submittedRows = rows.filter((ts) => ts.status === "SUBMITTED");
  const allSelected = submittedRows.length > 0 && selected.size === submittedRows.length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(submittedRows.map((ts) => ts.id)));
  }

  async function bulkApprove() {
    if (selected.size === 0 || loading) return;
    setLoading(true);
    const res = await fetch("/api/timesheets/bulk-approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(selected) }),
    });
    setLoading(false);
    if (res.ok) {
      setRows((prev) =>
        prev.map((ts) => selected.has(ts.id) ? { ...ts, status: "APPROVED" } : ts),
      );
      setSelected(new Set());
    }
  }

  return (
    <div className="space-y-4">
      {submittedRows.length > 0 && (
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} className="rounded" />
            <span className="text-[var(--text-muted)]">
              {selected.size > 0 ? `${selected.size} selected` : "Select submitted"}
            </span>
          </label>
          {selected.size > 0 && (
            <Button size="sm" onClick={bulkApprove} disabled={loading}>
              {loading ? "Approving…" : `Approve ${selected.size}`}
            </Button>
          )}
        </div>
      )}

      <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="w-8 py-2 px-3" />
              {["Period", "Member", "Status", "Total Hours"].map((h) => (
                <th key={h} className="text-left text-xs font-semibold text-[var(--text-muted)] py-2 px-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-sm text-[var(--text-muted)]">
                  No timesheets yet.
                </td>
              </tr>
            ) : (
              rows.map((ts) => {
                const week = new Date(ts.weekStart).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
                return (
                  <tr key={ts.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-bg)] transition-colors">
                    <td className="py-3 px-3">
                      {ts.status === "SUBMITTED" && (
                        <input
                          type="checkbox"
                          checked={selected.has(ts.id)}
                          onChange={() => toggle(ts.id)}
                          className="rounded cursor-pointer"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <Link href={`/timesheets/${ts.id}`} className="font-medium text-[var(--brand-primary)] hover:underline">
                        Week of {week}
                      </Link>
                    </td>
                    <td className="py-3 px-3 text-sm text-[var(--text-muted)]">{ts.memberName ?? "—"}</td>
                    <td className="py-3 px-3">
                      <Badge variant={statusVariant[ts.status] ?? "muted"}>{ts.status}</Badge>
                    </td>
                    <td className="py-3 px-3 text-sm text-right">{ts.totalHours.toFixed(1)}h</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
