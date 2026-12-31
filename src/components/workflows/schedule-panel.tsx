"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Schedule {
  id: string;
  cronExpr: string;
  timezone: string;
  isActive: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
}

export function SchedulePanel({ definitionId }: { definitionId: string }) {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [cronExpr, setCronExpr] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetch(`/api/workflows/definitions/${definitionId}/schedule`)
      .then((r) => r.json())
      .then((data) => {
        if (data.schedule) {
          setSchedule(data.schedule);
          setCronExpr(data.schedule.cronExpr);
          setTimezone(data.schedule.timezone);
        }
      })
      .finally(() => setLoading(false));
  }, [definitionId]);

  async function save() {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const res = await fetch(`/api/workflows/definitions/${definitionId}/schedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cronExpr, timezone, isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save schedule");
        return;
      }
      setSchedule(data.schedule);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    await fetch(`/api/workflows/definitions/${definitionId}/schedule`, { method: "DELETE" });
    setSchedule(null);
    setCronExpr("");
    setSaving(false);
  }

  if (loading) {
    return <div className="text-sm text-[var(--text-muted)]">Loading schedule…</div>;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
          Cron Expression
        </label>
        <Input
          value={cronExpr}
          onChange={(e) => setCronExpr(e.target.value)}
          placeholder="e.g. 0 9 * * 1 (every Monday at 9am)"
          className="font-mono text-sm"
        />
        <p className="text-xs text-[var(--text-muted)]">
          Standard 5-field cron: minute hour day month weekday
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
          Timezone
        </label>
        <Input
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          placeholder="UTC"
        />
      </div>

      {schedule && (
        <div className="text-xs text-[var(--text-muted)] space-y-1 bg-[var(--surface-bg)] rounded p-3">
          <p>
            <span className="font-medium">Next run:</span>{" "}
            {schedule.nextRunAt
              ? new Date(schedule.nextRunAt).toLocaleString()
              : "—"}
          </p>
          <p>
            <span className="font-medium">Last run:</span>{" "}
            {schedule.lastRunAt
              ? new Date(schedule.lastRunAt).toLocaleString()
              : "Never"}
          </p>
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}
      {success && <p className="text-xs text-green-600">Schedule saved.</p>}

      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={saving || !cronExpr.trim()}>
          {saving ? "Saving…" : schedule ? "Update Schedule" : "Enable Schedule"}
        </Button>
        {schedule && (
          <Button size="sm" variant="outline" onClick={remove} disabled={saving}>
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
