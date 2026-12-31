"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type KRStatus = "ON_TRACK" | "AT_RISK" | "BEHIND" | "ACHIEVED";

interface KeyResult {
  id: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string | null;
  status: KRStatus;
  dueDate: string | null;
}

const statusVariant: Record<KRStatus, "default" | "muted" | "outline"> = {
  ON_TRACK: "default",
  AT_RISK: "muted",
  BEHIND: "outline",
  ACHIEVED: "muted",
};

const statusColors: Record<KRStatus, string> = {
  ON_TRACK: "#22c55e",
  AT_RISK: "#eab308",
  BEHIND: "#ef4444",
  ACHIEVED: "#6b7280",
};

export function KeyResultList({ objectiveId }: { objectiveId: string }) {
  const [keyResults, setKeyResults] = useState<KeyResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTarget, setNewTarget] = useState("");
  const [newUnit, setNewUnit] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/objectives/${objectiveId}/key-results`)
      .then((r) => r.json())
      .then((d) => setKeyResults(d.keyResults ?? []))
      .finally(() => setLoading(false));
  }, [objectiveId]);

  async function addKeyResult() {
    if (!newTitle.trim() || !newTarget) return;
    setSaving(true);
    const res = await fetch(`/api/objectives/${objectiveId}/key-results`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle, targetValue: parseFloat(newTarget), unit: newUnit || undefined }),
    });
    const data = await res.json();
    if (res.ok) {
      setKeyResults((prev) => [...prev, data.keyResult]);
      setNewTitle("");
      setNewTarget("");
      setNewUnit("");
      setAdding(false);
    }
    setSaving(false);
  }

  async function updateProgress(kr: KeyResult, value: number) {
    const res = await fetch(`/api/objectives/${objectiveId}/key-results/${kr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentValue: value }),
    });
    const data = await res.json();
    if (res.ok) {
      setKeyResults((prev) => prev.map((k) => (k.id === kr.id ? data.keyResult : k)));
    }
  }

  async function deleteKR(id: string) {
    await fetch(`/api/objectives/${objectiveId}/key-results/${id}`, { method: "DELETE" });
    setKeyResults((prev) => prev.filter((k) => k.id !== id));
  }

  if (loading) return <p className="text-xs text-[var(--text-muted)]">Loading…</p>;

  return (
    <div className="space-y-3">
      {keyResults.map((kr) => {
        const pct = kr.targetValue > 0 ? Math.min(100, (kr.currentValue / kr.targetValue) * 100) : 0;
        return (
          <div key={kr.id} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--text-primary)]">{kr.title}</span>
              <div className="flex items-center gap-2">
                <Badge variant={statusVariant[kr.status]}>{kr.status.replace("_", " ")}</Badge>
                <button
                  onClick={() => deleteKR(kr.id)}
                  className="text-xs text-[var(--text-muted)] hover:text-red-500"
                >
                  ×
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, backgroundColor: statusColors[kr.status] }}
                />
              </div>
              <span className="text-xs text-[var(--text-muted)] w-20 text-right">
                {kr.currentValue}{kr.unit ? ` ${kr.unit}` : ""} / {kr.targetValue}{kr.unit ? ` ${kr.unit}` : ""}
              </span>
              <Input
                type="number"
                className="w-20 h-6 text-xs"
                defaultValue={kr.currentValue}
                onBlur={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!isNaN(v) && v !== kr.currentValue) updateProgress(kr, v);
                }}
              />
            </div>
          </div>
        );
      })}

      {adding ? (
        <div className="space-y-2 p-3 bg-[var(--surface-bg)] rounded border border-[var(--border)]">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Key result title"
            className="text-sm"
          />
          <div className="flex gap-2">
            <Input
              type="number"
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              placeholder="Target value"
              className="text-sm flex-1"
            />
            <Input
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              placeholder="Unit (e.g. %)"
              className="text-sm w-28"
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={addKeyResult} disabled={saving || !newTitle.trim() || !newTarget}>
              {saving ? "Saving…" : "Add"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="text-xs text-[var(--brand-primary)] hover:underline"
        >
          + Add key result
        </button>
      )}
    </div>
  );
}
