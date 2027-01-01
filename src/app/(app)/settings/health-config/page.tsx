"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface HealthConfig {
  atRiskOverduePct: number;
  offTrackOverduePct: number;
  atRiskBlockers: number;
  offTrackBlockers: number;
  progressBehindDays: number;
  formalChangeTimelineDays: number;
  formalChangeBudgetPct: number;
}

const DEFAULTS: HealthConfig = {
  atRiskOverduePct: 20,
  offTrackOverduePct: 40,
  atRiskBlockers: 2,
  offTrackBlockers: 5,
  progressBehindDays: 7,
  formalChangeTimelineDays: 14,
  formalChangeBudgetPct: 10,
};

export default function HealthConfigPage() {
  const [config, setConfig] = useState<HealthConfig>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function load() {
    fetch("/api/settings/health-config")
      .then((r) => r.ok ? r.json() as Promise<HealthConfig> : Promise.resolve(DEFAULTS))
      .then((data) => setConfig({ ...DEFAULTS, ...data }))
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);
    const res = await fetch("/api/settings/health-config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } else {
      setError("Failed to save.");
    }
    setSaving(false);
  }

  function field(key: keyof HealthConfig, label: string, unit: string) {
    return (
      <div>
        <label className="text-xs font-medium block mb-1" style={{ color: "var(--text-muted)" }}>
          {label} <span style={{ color: "var(--text-disabled)" }}>({unit})</span>
        </label>
        <input
          type="number"
          min={1}
          value={config[key]}
          onChange={(e) => setConfig((c) => ({ ...c, [key]: parseInt(e.target.value, 10) || 1 }))}
          className="input w-full"
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Health & Progress Thresholds</h2>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Configure when projects automatically move to AT_RISK or OFF_TRACK, and when change requests require formal approval
        </p>
      </div>

      {loading ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>Loading…</p>
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
          <div className="card p-4 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Overdue tasks</h3>
            <div className="grid grid-cols-2 gap-4">
              {field("atRiskOverduePct", "AT_RISK threshold", "% of tasks overdue")}
              {field("offTrackOverduePct", "OFF_TRACK threshold", "% of tasks overdue")}
            </div>
          </div>

          <div className="card p-4 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Active blockers</h3>
            <div className="grid grid-cols-2 gap-4">
              {field("atRiskBlockers", "AT_RISK threshold", "blocker count")}
              {field("offTrackBlockers", "OFF_TRACK threshold", "blocker count")}
            </div>
          </div>

          <div className="card p-4 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>Schedule and change requests</h3>
            <div className="grid grid-cols-2 gap-4">
              {field("progressBehindDays", "Behind schedule", "days behind expected")}
              {field("formalChangeTimelineDays", "Formal change required after", "days of timeline slip")}
              {field("formalChangeBudgetPct", "Formal change required after", "% budget deviation")}
            </div>
          </div>

          {error && <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>}
          {saved && <p className="text-xs" style={{ color: "var(--color-success)" }}>Saved.</p>}

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Save thresholds"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
