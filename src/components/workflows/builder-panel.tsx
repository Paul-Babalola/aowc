"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Step {
  id: string;
  name: string;
  type: string;
  description?: string;
}

interface BuilderPanelProps {
  definitionId: string;
  initialSteps: Step[];
  definitionStatus: string;
}

const STEP_TYPES = ["APPROVAL", "TASK", "NOTIFICATION", "CONDITION", "INTEGRATION", "WAIT"];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function BuilderPanel({ definitionId, initialSteps, definitionStatus }: BuilderPanelProps) {
  const router = useRouter();
  const [steps, setSteps] = useState<Step[]>(initialSteps);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("TASK");

  const isReadOnly = definitionStatus === "ARCHIVED";

  function addStep() {
    if (!newName.trim()) return;
    setSteps((prev) => [...prev, { id: uid(), name: newName.trim(), type: newType }]);
    setNewName("");
  }

  function removeStep(id: string) {
    setSteps((prev) => prev.filter((s) => s.id !== id));
  }

  function moveStep(id: string, dir: -1 | 1) {
    setSteps((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx < 0) return prev;
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const arr = [...prev];
      [arr[idx], arr[next]] = [arr[next], arr[idx]];
      return arr;
    });
  }

  async function save() {
    setSaving(true);
    try {
      await fetch(`/api/workflows/${definitionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stepsJson: steps }),
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setPublishing(true);
    try {
      await save();
      await fetch(`/api/workflows/${definitionId}/publish`, { method: "POST" });
      router.refresh();
      router.push(`/workflows/${definitionId}`);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
        <h3 className="font-semibold text-sm mb-3">Steps</h3>
        {steps.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No steps yet. Add one below.</p>
        ) : (
          <ol className="space-y-2">
            {steps.map((step, i) => (
              <li key={step.id} className="flex items-center gap-2 bg-[var(--surface-bg)] border border-[var(--border)] rounded px-3 py-2">
                <span className="text-xs font-mono text-[var(--text-muted)] w-4">{i + 1}</span>
                <span className="flex-1 text-sm font-medium">{step.name}</span>
                <span className="text-xs bg-white border border-[var(--border)] px-1.5 py-0.5 rounded text-[var(--text-muted)]">
                  {step.type}
                </span>
                {!isReadOnly && (
                  <>
                    <button onClick={() => moveStep(step.id, -1)} disabled={i === 0} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 text-xs">▲</button>
                    <button onClick={() => moveStep(step.id, 1)} disabled={i === steps.length - 1} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 text-xs">▼</button>
                    <button onClick={() => removeStep(step.id)} className="text-[var(--status-danger)] hover:opacity-80 text-xs">✕</button>
                  </>
                )}
              </li>
            ))}
          </ol>
        )}

        {!isReadOnly && (
          <div className="mt-4 flex gap-2">
            <Input
              placeholder="Step name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addStep()}
              className="flex-1"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="border border-[var(--border)] rounded-md px-2 text-sm bg-white text-[var(--text-primary)]"
            >
              {STEP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <Button size="sm" onClick={addStep}>Add</Button>
          </div>
        )}
      </div>

      {!isReadOnly && (
        <div className="flex gap-3">
          <Button variant="outline" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save Draft"}
          </Button>
          <Button onClick={publish} disabled={publishing || steps.length === 0}
            style={{ backgroundColor: "var(--brand-primary)", color: "#fff" }}
          >
            {publishing ? "Publishing…" : "Publish"}
          </Button>
        </div>
      )}
    </div>
  );
}
