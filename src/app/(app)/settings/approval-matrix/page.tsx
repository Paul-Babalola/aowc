"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, ToggleLeft, ToggleRight } from "lucide-react";

interface ApprovalLevel {
  level: number;
  role?: string;
  memberId?: string;
  type: "APPROVE" | "ACKNOWLEDGE" | "REVIEW";
  required: boolean;
}

interface ApprovalMatrix {
  id: string;
  name: string;
  proposalType: string | null;
  category: string | null;
  impactLevel: string | null;
  levelsJson: ApprovalLevel[];
  isActive: boolean;
  createdAt: string;
}

const IMPACT_COLORS: Record<string, string> = {
  LOW: "success",
  MEDIUM: "warning",
  HIGH: "warning",
  CRITICAL: "danger",
};

export default function ApprovalMatrixPage() {
  const [matrices, setMatrices] = useState<ApprovalMatrix[]>([]);
  const [loading, setLoading] = useState(true); // true = show spinner on first load
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [proposalType, setProposalType] = useState("");
  const [category, setCategory] = useState("");
  const [impactLevel, setImpactLevel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function load() {
    fetch("/api/settings/approval-matrix")
      .then((r) => r.ok ? r.json() as Promise<ApprovalMatrix[]> : Promise.resolve([]))
      .then((data) => setMatrices(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/settings/approval-matrix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        proposalType: proposalType || null,
        category: category || null,
        impactLevel: impactLevel || null,
        levelsJson: [],
      }),
    });
    if (res.ok) {
      setShowForm(false);
      setName(""); setProposalType(""); setCategory(""); setImpactLevel("");
      load();
    } else {
      setError("Failed to create matrix.");
    }
    setSaving(false);
  }

  async function toggleActive(matrix: ApprovalMatrix) {
    await fetch(`/api/settings/approval-matrix/${matrix.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !matrix.isActive }),
    });
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this approval matrix?")) return;
    await fetch(`/api/settings/approval-matrix/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Approval Matrix</h2>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>Configure proposal routing rules by type, category, and impact level</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="h-3.5 w-3.5 mr-1.5" />New Matrix
        </Button>
      </div>

      {showForm && (
        <form onSubmit={(e) => void handleCreate(e)} className="card p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Critical proposals"
                className="input mt-1 w-full"
              />
            </div>
            <div>
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Proposal type</label>
              <select value={proposalType} onChange={(e) => setProposalType(e.target.value)} className="input mt-1 w-full">
                <option value="">Any</option>
                <option value="BOTTOM_UP">Bottom-up</option>
                <option value="TOP_DOWN">Top-down</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Impact level</label>
              <select value={impactLevel} onChange={(e) => setImpactLevel(e.target.value)} className="input mt-1 w-full">
                <option value="">Any</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Category</label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Leave blank to match all categories"
                className="input mt-1 w-full"
              />
            </div>
          </div>
          {error && <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>}
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Create"}</Button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <p className="text-sm p-4" style={{ color: "var(--text-muted)" }}>Loading…</p>
        ) : matrices.length === 0 ? (
          <p className="text-sm p-4" style={{ color: "var(--text-muted)" }}>No approval matrices configured. Create one to override the default manager-chain routing.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Applies to</th>
                <th>Levels</th>
                <th>Status</th>
                <th style={{ width: 80 }} />
              </tr>
            </thead>
            <tbody>
              {matrices.map((m) => (
                <tr key={m.id}>
                  <td className="font-medium" style={{ color: "var(--text-primary)" }}>{m.name}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {m.proposalType && <Badge variant="muted">{m.proposalType.toLowerCase()}</Badge>}
                      {m.impactLevel && (
                        <Badge variant={(IMPACT_COLORS[m.impactLevel] as "success" | "warning" | "danger" | "muted") ?? "muted"}>
                          {m.impactLevel.toLowerCase()}
                        </Badge>
                      )}
                      {m.category && <Badge variant="muted">{m.category}</Badge>}
                      {!m.proposalType && !m.impactLevel && !m.category && (
                        <span className="text-xs" style={{ color: "var(--text-muted)" }}>All proposals</span>
                      )}
                    </div>
                  </td>
                  <td className="text-sm" style={{ color: "var(--text-muted)" }}>
                    {m.levelsJson.length} level{m.levelsJson.length !== 1 ? "s" : ""}
                  </td>
                  <td>
                    <Badge variant={m.isActive ? "success" : "muted"}>{m.isActive ? "Active" : "Inactive"}</Badge>
                  </td>
                  <td>
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        onClick={() => void toggleActive(m)}
                        title={m.isActive ? "Deactivate" : "Activate"}
                        className="p-1.5 rounded hover:bg-[var(--surface-bg)]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {m.isActive ? <ToggleRight className="h-4 w-4" style={{ color: "var(--color-success)" }} /> : <ToggleLeft className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={() => void handleDelete(m.id)}
                        className="p-1.5 rounded hover:bg-[var(--surface-bg)]"
                        style={{ color: "var(--color-danger)" }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
