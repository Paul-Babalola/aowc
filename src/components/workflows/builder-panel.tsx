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
  conditionTrueBranch?: string;
  conditionFalseBranch?: string;
  parallelBranches?: string[];
  joinAfter?: string;
}

interface BuilderPanelProps {
  definitionId: string;
  initialSteps: Step[];
  definitionStatus: string;
}

const STEP_TYPES = ["TASK", "APPROVAL", "NOTIFICATION", "CONDITION", "PARALLEL", "INTEGRATION", "WAIT"];

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function resolveStepName(steps: Step[], name: string): string {
  const found = steps.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  return found?.id ?? name.trim();
}

export function BuilderPanel({ definitionId, initialSteps, definitionStatus }: BuilderPanelProps) {
  const router = useRouter();
  const [steps, setSteps] = useState<Step[]>(initialSteps);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("TASK");
  // Branch config for selected step
  const [editingBranches, setEditingBranches] = useState<string | null>(null);
  const [trueBranch, setTrueBranch] = useState("");
  const [falseBranch, setFalseBranch] = useState("");
  const [parallelBranchText, setParallelBranchText] = useState("");
  const [joinAfter, setJoinAfter] = useState("");

  const isReadOnly = definitionStatus === "ARCHIVED";

  function addStep() {
    if (!newName.trim()) return;
    setSteps((prev) => [...prev, { id: uid(), name: newName.trim(), type: newType }]);
    setNewName("");
  }

  function removeStep(id: string) {
    setSteps((prev) => prev.filter((s) => s.id !== id));
    if (editingBranches === id) setEditingBranches(null);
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

  function openBranchEditor(step: Step) {
    setEditingBranches(step.id);
    if (step.type === "CONDITION") {
      const tb = step.conditionTrueBranch ? (steps.find((s) => s.id === step.conditionTrueBranch)?.name ?? step.conditionTrueBranch) : "";
      const fb = step.conditionFalseBranch ? (steps.find((s) => s.id === step.conditionFalseBranch)?.name ?? step.conditionFalseBranch) : "";
      setTrueBranch(tb);
      setFalseBranch(fb);
    } else if (step.type === "PARALLEL") {
      const branchNames = (step.parallelBranches ?? [])
        .map((id) => steps.find((s) => s.id === id)?.name ?? id)
        .join("\n");
      setParallelBranchText(branchNames);
      const ja = step.joinAfter ? (steps.find((s) => s.id === step.joinAfter)?.name ?? step.joinAfter) : "";
      setJoinAfter(ja);
    }
  }

  function saveBranches() {
    if (!editingBranches) return;
    const step = steps.find((s) => s.id === editingBranches);
    if (!step) return;

    setSteps((prev) =>
      prev.map((s) => {
        if (s.id !== editingBranches) return s;
        if (s.type === "CONDITION") {
          return {
            ...s,
            conditionTrueBranch: trueBranch.trim() ? resolveStepName(prev, trueBranch) : undefined,
            conditionFalseBranch: falseBranch.trim() ? resolveStepName(prev, falseBranch) : undefined,
          };
        }
        if (s.type === "PARALLEL") {
          const branches = parallelBranchText
            .split("\n")
            .map((n) => n.trim())
            .filter(Boolean)
            .map((name) => resolveStepName(prev, name));
          return {
            ...s,
            parallelBranches: branches,
            joinAfter: joinAfter.trim() ? resolveStepName(prev, joinAfter) : undefined,
          };
        }
        return s;
      }),
    );
    setEditingBranches(null);
  }

  function branchLabel(step: Step): string | null {
    if (step.type === "CONDITION") {
      const t = step.conditionTrueBranch ? (steps.find((s) => s.id === step.conditionTrueBranch)?.name ?? step.conditionTrueBranch) : "?";
      const f = step.conditionFalseBranch ? (steps.find((s) => s.id === step.conditionFalseBranch)?.name ?? step.conditionFalseBranch) : "?";
      return `→ true: ${t} · false: ${f}`;
    }
    if (step.type === "PARALLEL" && step.parallelBranches?.length) {
      const names = step.parallelBranches.map((id) => steps.find((s) => s.id === id)?.name ?? id).join(", ");
      return `→ branches: ${names}`;
    }
    return null;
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

  const editingStep = editingBranches ? steps.find((s) => s.id === editingBranches) : null;

  return (
    <div className="space-y-6">
      <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
        <h3 className="font-semibold text-sm mb-3">Steps</h3>
        {steps.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No steps yet. Add one below.</p>
        ) : (
          <ol className="space-y-2">
            {steps.map((step, i) => {
              const label = branchLabel(step);
              const hasBranchConfig = step.type === "CONDITION" || step.type === "PARALLEL";
              return (
                <li key={step.id} className="bg-[var(--surface-bg)] border border-[var(--border)] rounded px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-[var(--text-muted)] w-4">{i + 1}</span>
                    <span className="flex-1 text-sm font-medium">{step.name}</span>
                    <span className="text-xs bg-white border border-[var(--border)] px-1.5 py-0.5 rounded text-[var(--text-muted)]">
                      {step.type}
                    </span>
                    {!isReadOnly && hasBranchConfig && (
                      <button
                        onClick={() => openBranchEditor(step)}
                        className="text-xs text-[var(--brand-primary)] hover:underline"
                      >
                        branches
                      </button>
                    )}
                    {!isReadOnly && (
                      <>
                        <button onClick={() => moveStep(step.id, -1)} disabled={i === 0} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 text-xs">▲</button>
                        <button onClick={() => moveStep(step.id, 1)} disabled={i === steps.length - 1} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 text-xs">▼</button>
                        <button onClick={() => removeStep(step.id)} className="text-[var(--status-danger)] hover:opacity-80 text-xs">✕</button>
                      </>
                    )}
                  </div>
                  {label && (
                    <p className="text-xs text-[var(--text-muted)] mt-1 ml-6">{label}</p>
                  )}
                </li>
              );
            })}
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

      {/* Branch editor panel */}
      {editingStep && (
        <div className="bg-[var(--surface-card)] border border-[var(--brand-primary)]/30 rounded-lg p-4 space-y-3">
          <h3 className="font-semibold text-sm">
            Configure branches — <span className="font-normal text-[var(--text-muted)]">{editingStep.name}</span>
          </h3>
          {editingStep.type === "CONDITION" && (
            <>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">If true → step name</label>
                <Input
                  placeholder="Step name for true branch"
                  value={trueBranch}
                  onChange={(e) => setTrueBranch(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">If false → step name</label>
                <Input
                  placeholder="Step name for false branch"
                  value={falseBranch}
                  onChange={(e) => setFalseBranch(e.target.value)}
                />
              </div>
            </>
          )}
          {editingStep.type === "PARALLEL" && (
            <>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Branch step names (one per line)</label>
                <textarea
                  className="w-full border border-[var(--border)] rounded-md px-3 py-2 text-sm bg-white text-[var(--text-primary)] resize-none"
                  rows={3}
                  placeholder={"Step A\nStep B\nStep C"}
                  value={parallelBranchText}
                  onChange={(e) => setParallelBranchText(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Join after (step name, optional)</label>
                <Input
                  placeholder="Step to run after all branches complete"
                  value={joinAfter}
                  onChange={(e) => setJoinAfter(e.target.value)}
                />
              </div>
            </>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={saveBranches} style={{ backgroundColor: "var(--brand-primary)", color: "#fff" }}>
              Save branches
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditingBranches(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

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
