"use client";

import { useState, useEffect } from "react";
import { Plus, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface CheckIn {
  id: string;
  quarter: number;
  year: number;
  summary: string | null;
  confidence: number | null;
  createdAt: string;
}

function confidenceVariant(c: number): "success" | "warning" | "danger" {
  if (c >= 8) return "success";
  if (c >= 5) return "warning";
  return "danger";
}

export function CheckInsPanel({ objectiveId }: { objectiveId: string }) {
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    quarter: new Date().getMonth() < 3 ? 1 : new Date().getMonth() < 6 ? 2 : new Date().getMonth() < 9 ? 3 : 4,
    year: new Date().getFullYear(),
    summary: "",
    confidence: 7,
  });

  useEffect(() => {
    fetch(`/api/objectives/${objectiveId}/check-ins`)
      .then((r) => r.json())
      .then(setCheckIns)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [objectiveId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/objectives/${objectiveId}/check-ins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const created = await res.json();
        setCheckIns((prev) => [created, ...prev]);
        setAdding(false);
        setForm((f) => ({ ...f, summary: "", confidence: 7 }));
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteCheckIn(id: string) {
    const res = await fetch(`/api/objectives/${objectiveId}/check-ins/${id}`, { method: "DELETE" });
    if (res.ok) setCheckIns((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Quarterly Check-ins</CardTitle>
          <Button size="sm" variant="outline" onClick={() => setAdding((v) => !v)}>
            {adding ? <ChevronUp className="h-3.5 w-3.5 mr-1" /> : <Plus className="h-3.5 w-3.5 mr-1" />}
            {adding ? "Cancel" : "Add Check-in"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {adding && (
          <form onSubmit={submit} className="rounded-lg border border-[var(--border)] p-4 space-y-3 bg-[var(--surface-bg)]">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Quarter</label>
                <select
                  className="w-full rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-sm text-[var(--text-primary)]"
                  value={form.quarter}
                  onChange={(e) => setForm((f) => ({ ...f, quarter: Number(e.target.value) }))}
                >
                  <option value={1}>Q1</option>
                  <option value={2}>Q2</option>
                  <option value={3}>Q3</option>
                  <option value={4}>Q4</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Year</label>
                <input
                  type="number"
                  className="w-full rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-sm text-[var(--text-primary)]"
                  value={form.year}
                  onChange={(e) => setForm((f) => ({ ...f, year: Number(e.target.value) }))}
                  min={2020}
                  max={2100}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                  Confidence ({form.confidence}/10)
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={form.confidence}
                  onChange={(e) => setForm((f) => ({ ...f, confidence: Number(e.target.value) }))}
                  className="w-full mt-1"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">Summary</label>
              <textarea
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none"
                rows={3}
                placeholder="How is this objective progressing this quarter?"
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="text-sm text-[var(--text-muted)] py-4 text-center">Loading…</p>
        ) : checkIns.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-6 text-center">No check-ins yet. Add the first one above.</p>
        ) : (
          <div className="space-y-3">
            {checkIns.map((ci) => (
              <div
                key={ci.id}
                className="flex items-start gap-3 rounded-lg border border-[var(--border)] p-3 bg-[var(--surface-bg)]"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      Q{ci.quarter} {ci.year}
                    </span>
                    {ci.confidence !== null && (
                      <Badge variant={confidenceVariant(ci.confidence)}>
                        Confidence: {ci.confidence}/10
                      </Badge>
                    )}
                    <span className="text-xs text-[var(--text-muted)] ml-auto">
                      {new Date(ci.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                  </div>
                  {ci.summary && (
                    <p className="text-sm text-[var(--text-secondary)]">{ci.summary}</p>
                  )}
                </div>
                <button
                  onClick={() => deleteCheckIn(ci.id)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--status-danger)] transition-colors shrink-0"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
