"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type TimesheetStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED";

interface Entry {
  id: string;
  date: string;
  hours: string | number;
  description: string | null;
  taskId: string | null;
  projectId: string | null;
}

interface Props {
  timesheetId: string;
  weekStart: Date;
  initialStatus: TimesheetStatus;
}

function statusVariant(s: TimesheetStatus): "muted" | "info" | "success" | "danger" {
  if (s === "DRAFT") return "muted";
  if (s === "SUBMITTED") return "info";
  if (s === "APPROVED") return "success";
  return "danger";
}

function statusLabel(s: TimesheetStatus) {
  return s.charAt(0) + s.slice(1).toLowerCase();
}

function getDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function TimesheetWeek({ timesheetId, weekStart, initialStatus }: Props) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [status, setStatus] = useState<TimesheetStatus>(initialStatus);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [description, setDescription] = useState("");

  const days = getDays(weekStart);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/timesheets/${timesheetId}/entries`)
      .then((r) => r.json())
      .then((data: { entries: Entry[] }) => setEntries(data.entries ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [timesheetId]);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  function hoursForDay(day: Date): number {
    return entries
      .filter((e) => e.date.slice(0, 10) === dateKey(day))
      .reduce((sum, e) => sum + Number(e.hours), 0);
  }

  const totalHours = entries.reduce((sum, e) => sum + Number(e.hours), 0);

  async function logHours(day: Date, hours: number) {
    if (hours <= 0 || hours > 24) return;
    await fetch(`/api/timesheets/${timesheetId}/entries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: day.toISOString(),
        hours,
        description: description || null,
      }),
    });
    load();
  }

  async function submit() {
    setSubmitting(true);
    const res = await fetch(`/api/timesheets/${timesheetId}/submit`, { method: "POST" });
    if (res.ok) setStatus("SUBMITTED");
    setSubmitting(false);
  }

  if (loading) {
    return <div className="py-6 text-center text-sm text-[var(--text-muted)]">Loading…</div>;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>
            Week of{" "}
            {weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-sm text-[var(--text-muted)]">{totalHours.toFixed(1)}h logged</span>
            <Badge variant={statusVariant(status)}>{statusLabel(status)}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)]">
                {days.map((d) => (
                  <th key={dateKey(d)} className="pb-2 text-center font-medium text-[var(--text-muted)] min-w-[80px]">
                    <div>{d.toLocaleDateString("en-US", { weekday: "short" })}</div>
                    <div className="text-xs">{d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                  </th>
                ))}
                <th className="pb-2 text-right font-medium text-[var(--text-muted)]">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                {days.map((d) => {
                  const h = hoursForDay(d);
                  return (
                    <td key={dateKey(d)} className="py-2 px-1 text-center">
                      {status === "DRAFT" ? (
                        <Input
                          type="number"
                          min={0}
                          max={24}
                          step={0.5}
                          className="h-8 w-16 text-center text-xs mx-auto"
                          defaultValue={h > 0 ? h : ""}
                          placeholder="0"
                          onBlur={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v) && v !== h) logHours(d, v);
                          }}
                        />
                      ) : (
                        <span className={h > 0 ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"}>
                          {h > 0 ? `${h}h` : "—"}
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="py-2 text-right font-semibold text-[var(--text-primary)]">
                  {totalHours.toFixed(1)}h
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {status === "DRAFT" && (
          <div className="space-y-2">
            <Input
              placeholder="Description / note (optional, applies to next entry)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-sm"
            />
            <Button
              size="sm"
              onClick={submit}
              disabled={submitting || totalHours === 0}
            >
              {submitting ? "Submitting…" : "Submit for approval"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
