"use client";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Zap } from "lucide-react";

const EVENT_TYPES = [
  { value: "task.created", label: "Task created" },
  { value: "task.completed", label: "Task completed" },
  { value: "proposal.submitted", label: "Proposal submitted" },
  { value: "proposal.approved", label: "Proposal approved" },
  { value: "project.created", label: "Project created" },
  { value: "project.completed", label: "Project completed" },
];

interface Trigger {
  id: string;
  eventType: string;
  conditions: { field: string; operator: string; value: string }[];
  isActive: boolean;
}

export function TriggerPanel({ definitionId }: { definitionId: string }) {
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [adding, setAdding] = useState(false);
  const [newEvent, setNewEvent] = useState("task.created");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/workflows/definitions/${definitionId}/triggers`)
      .then((r) => r.json())
      .then((data) => setTriggers(Array.isArray(data) ? data : []));
  }, [definitionId]);

  async function addTrigger() {
    setSaving(true);
    const res = await fetch(`/api/workflows/definitions/${definitionId}/triggers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: newEvent, conditions: [], isActive: true }),
    });
    if (res.ok) {
      const t = await res.json();
      setTriggers((prev) => [...prev, t]);
      setAdding(false);
    }
    setSaving(false);
  }

  async function removeTrigger(triggerId: string) {
    await fetch(`/api/workflows/definitions/${definitionId}/triggers`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ triggerId }),
    });
    setTriggers((prev) => prev.filter((t) => t.id !== triggerId));
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-[var(--brand-primary)]" />
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Event Triggers</h3>
        </div>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" />
          Add trigger
        </Button>
      </div>

      {triggers.length === 0 && !adding && (
        <p className="text-xs text-[var(--text-muted)]">
          No triggers configured. This workflow starts manually only.
        </p>
      )}

      {triggers.map((t) => (
        <div
          key={t.id}
          className="flex items-center justify-between p-3 rounded-lg bg-[var(--surface-bg)] border border-[var(--border)]"
        >
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {EVENT_TYPES.find((e) => e.value === t.eventType)?.label ?? t.eventType}
            </p>
            <p className="text-xs text-[var(--text-muted)]">{t.isActive ? "Active" : "Inactive"}</p>
          </div>
          <button
            onClick={() => removeTrigger(t.id)}
            className="p-1.5 rounded hover:bg-red-50 text-[var(--text-muted)] hover:text-red-500 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}

      {adding && (
        <div className="p-4 rounded-lg border border-[var(--border)] space-y-3">
          <label className="text-xs font-medium text-[var(--text-muted)]">Event type</label>
          <select
            value={newEvent}
            onChange={(e) => setNewEvent(e.target.value)}
            className="w-full text-sm border border-[var(--border)] rounded-lg px-3 py-2 bg-white"
          >
            {EVENT_TYPES.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button size="sm" onClick={addTrigger} disabled={saving}>
              {saving ? "Saving…" : "Add"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
