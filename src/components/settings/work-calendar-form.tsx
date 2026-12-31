"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface Props {
  initial?: {
    name: string;
    timezone: string;
    workdayStart: string;
    workdayEnd: string;
    workDays: number[];
    isDefault: boolean;
  };
  onSave: (data: {
    name: string;
    timezone: string;
    workdayStart: string;
    workdayEnd: string;
    workDays: number[];
    isDefault: boolean;
  }) => Promise<void>;
  onCancel?: () => void;
}

export function WorkCalendarForm({ initial, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [timezone, setTimezone] = useState(initial?.timezone ?? "UTC");
  const [start, setStart] = useState(initial?.workdayStart ?? "09:00");
  const [end, setEnd] = useState(initial?.workdayEnd ?? "17:00");
  const [workDays, setWorkDays] = useState<number[]>(initial?.workDays ?? [1, 2, 3, 4, 5]);
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function toggleDay(d: number) {
    setWorkDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({ name, timezone, workdayStart: start, workdayEnd: end, workDays, isDefault });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <label className="text-sm font-medium text-[var(--text-primary)]">Name</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Standard Work Week" required />
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium text-[var(--text-primary)]">Timezone</label>
        <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="UTC" />
        <p className="text-xs text-[var(--text-muted)]">IANA timezone (e.g. America/New_York, Europe/London)</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-medium text-[var(--text-primary)]">Day start</label>
          <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium text-[var(--text-primary)]">Day end</label>
          <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium text-[var(--text-primary)]">Work days</label>
        <div className="flex gap-1.5 flex-wrap">
          {DAYS.map((label, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => toggleDay(idx)}
              className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                workDays.includes(idx)
                  ? "bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]"
                  : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--brand-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(e) => setIsDefault(e.target.checked)}
          className="rounded"
        />
        <span className="text-sm text-[var(--text-primary)]">Set as default calendar</span>
      </label>

      {error && <p className="text-sm text-[var(--status-danger)]">{error}</p>}

      <div className="flex gap-2">
        <Button type="submit" disabled={saving} size="sm">
          {saving ? "Saving…" : "Save calendar"}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
