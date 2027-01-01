"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

interface SensitiveRecord {
  id: string;
  resourceType: string;
  resourceId: string;
  classification: string;
  ownerId: string;
  createdAt: string;
}

const CLASSIFICATION_COLORS: Record<string, "danger" | "warning" | "muted"> = {
  HR: "warning",
  FINANCIAL: "danger",
  COMPLIANCE: "danger",
  CUSTOMER: "warning",
  RESTRICTED: "danger",
};

export default function SensitiveRecordsPage() {
  const [records, setRecords] = useState<SensitiveRecord[]>([]);
  const [loading, setLoading] = useState(true); // true = show spinner on first load
  const [showForm, setShowForm] = useState(false);
  const [resourceType, setResourceType] = useState<"project" | "knowledge" | "document">("project");
  const [resourceId, setResourceId] = useState("");
  const [classification, setClassification] = useState("RESTRICTED");
  const [ownerId, setOwnerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function load() {
    fetch("/api/settings/sensitive-records")
      .then((r) => r.ok ? r.json() as Promise<SensitiveRecord[]> : Promise.resolve([]))
      .then((data) => setRecords(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/settings/sensitive-records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resourceType, resourceId, classification, ownerId }),
    });
    if (res.ok) {
      setShowForm(false);
      setResourceId(""); setOwnerId("");
      load();
    } else {
      const data = await res.json().catch(() => ({}));
      setError((data as { error?: string }).error ?? "Failed to tag record.");
    }
    setSaving(false);
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove sensitive classification from this record?")) return;
    await fetch(`/api/settings/sensitive-records/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Sensitive Records</h2>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>Tag resources as sensitive so only approved requesters can access them</p>
        </div>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="h-3.5 w-3.5 mr-1.5" />Tag Record
        </Button>
      </div>

      {showForm && (
        <form onSubmit={(e) => void handleCreate(e)} className="card p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Resource type *</label>
              <select value={resourceType} onChange={(e) => setResourceType(e.target.value as typeof resourceType)} className="input mt-1 w-full">
                <option value="project">Project</option>
                <option value="knowledge">Knowledge item</option>
                <option value="document">Document</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Resource ID *</label>
              <input
                required
                value={resourceId}
                onChange={(e) => setResourceId(e.target.value)}
                placeholder="Paste the resource ID"
                className="input mt-1 w-full"
              />
            </div>
            <div>
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Classification *</label>
              <select value={classification} onChange={(e) => setClassification(e.target.value)} className="input mt-1 w-full">
                <option value="RESTRICTED">Restricted</option>
                <option value="HR">HR</option>
                <option value="FINANCIAL">Financial</option>
                <option value="COMPLIANCE">Compliance</option>
                <option value="CUSTOMER">Customer</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Data owner member ID *</label>
              <input
                required
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                placeholder="Member ID of data owner"
                className="input mt-1 w-full"
              />
            </div>
          </div>
          {error && <p className="text-xs" style={{ color: "var(--color-danger)" }}>{error}</p>}
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Tag"}</Button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        {loading ? (
          <p className="text-sm p-4" style={{ color: "var(--text-muted)" }}>Loading…</p>
        ) : records.length === 0 ? (
          <p className="text-sm p-4" style={{ color: "var(--text-muted)" }}>No records tagged as sensitive. Tag a resource to require approved access requests before it can be viewed.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Resource</th>
                <th>ID</th>
                <th>Classification</th>
                <th>Owner ID</th>
                <th style={{ width: 48 }} />
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Badge variant="muted">{r.resourceType}</Badge>
                  </td>
                  <td>
                    <code className="text-xs" style={{ color: "var(--text-muted)" }}>{r.resourceId}</code>
                  </td>
                  <td>
                    <Badge variant={CLASSIFICATION_COLORS[r.classification] ?? "muted"}>
                      {r.classification}
                    </Badge>
                  </td>
                  <td>
                    <code className="text-xs" style={{ color: "var(--text-muted)" }}>{r.ownerId}</code>
                  </td>
                  <td>
                    <button
                      onClick={() => void handleDelete(r.id)}
                      className="p-1.5 rounded hover:bg-[var(--surface-bg)]"
                      style={{ color: "var(--color-danger)" }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
