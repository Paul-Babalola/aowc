"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2 } from "lucide-react";

type KRStatus = "ON_TRACK" | "AT_RISK" | "BEHIND" | "ACHIEVED";

interface KeyResult {
  id: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string | null;
  status: KRStatus;
}

interface KeyResultsPanelProps {
  objectiveId: string;
  initialKeyResults: KeyResult[];
}

function statusVariant(s: KRStatus): "success" | "warning" | "danger" | "muted" {
  if (s === "ACHIEVED") return "success";
  if (s === "ON_TRACK") return "success";
  if (s === "AT_RISK") return "warning";
  if (s === "BEHIND") return "danger";
  return "muted";
}

function statusLabel(s: KRStatus) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function KeyResultsPanel({ objectiveId, initialKeyResults }: KeyResultsPanelProps) {
  const [keyResults, setKeyResults] = useState<KeyResult[]>(initialKeyResults);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [unit, setUnit] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addKeyResult() {
    if (!title.trim() || !targetValue) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/objectives/${objectiveId}/key-results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          targetValue: parseFloat(targetValue),
          unit: unit.trim() || undefined,
        }),
      });
      if (!res.ok) { setError("Failed to add key result"); return; }
      const { keyResult } = await res.json();
      setKeyResults((prev) => [...prev, keyResult]);
      setTitle("");
      setTargetValue("");
      setUnit("");
      setAdding(false);
    } finally {
      setSaving(false);
    }
  }

  async function updateProgress(krId: string, value: number) {
    const res = await fetch(`/api/objectives/${objectiveId}/key-results`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: krId, currentValue: value }),
    });
    if (res.ok) {
      const { keyResult } = await res.json();
      setKeyResults((prev) => prev.map((kr) => (kr.id === krId ? keyResult : kr)));
    }
  }

  async function deleteKR(krId: string) {
    const res = await fetch(`/api/objectives/${objectiveId}/key-results?krId=${krId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setKeyResults((prev) => prev.filter((kr) => kr.id !== krId));
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Key Results ({keyResults.length})</CardTitle>
          <Button size="sm" variant="outline" onClick={() => setAdding((v) => !v)}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Add Key Result
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        {adding && (
          <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: "var(--border)" }}>
            <Input
              placeholder="Key result title (e.g. Increase NPS to 60)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Target value"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="flex-1"
              />
              <Input
                placeholder="Unit (e.g. %, pts)"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="flex-1"
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={addKeyResult} disabled={saving || !title.trim() || !targetValue}>
                {saving ? "Saving…" : "Save"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
            {error && <p className="text-xs" style={{ color: "var(--status-danger)" }}>{error}</p>}
          </div>
        )}

        {keyResults.length === 0 && !adding ? (
          <p className="text-sm text-center py-6" style={{ color: "var(--text-muted)" }}>
            No key results yet. Add one to track measurable progress.
          </p>
        ) : (
          keyResults.map((kr) => {
            const pct = kr.targetValue > 0 ? Math.min(100, Math.round((kr.currentValue / kr.targetValue) * 100)) : 0;
            return (
              <div
                key={kr.id}
                className="rounded-lg border p-3 space-y-2"
                style={{ borderColor: "var(--border)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-1">{kr.title}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {kr.currentValue}{kr.unit ? ` ${kr.unit}` : ""} / {kr.targetValue}{kr.unit ? ` ${kr.unit}` : ""} · {pct}%
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={statusVariant(kr.status)}>{statusLabel(kr.status)}</Badge>
                    <button
                      onClick={() => deleteKR(kr.id)}
                      className="p-1 rounded hover:bg-[var(--surface-bg)] transition-colors"
                      title="Remove key result"
                    >
                      <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--surface-bg)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor:
                        pct >= 100 ? "var(--status-success)"
                          : pct >= 60 ? "var(--status-warning)"
                            : "var(--status-danger)",
                    }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--text-muted)]">Update progress:</span>
                  <Input
                    type="number"
                    className="h-7 w-24 text-xs"
                    defaultValue={kr.currentValue}
                    onBlur={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!isNaN(v) && v !== kr.currentValue) updateProgress(kr.id, v);
                    }}
                  />
                  {kr.unit && <span className="text-xs text-[var(--text-muted)]">{kr.unit}</span>}
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
