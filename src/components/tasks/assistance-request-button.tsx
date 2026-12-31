"use client";

import { useState, useEffect } from "react";
import { Users, ChevronDown, ChevronUp, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Member {
  id: string;
  userId: string;
  user: { name: string | null; email: string };
}

interface AssistanceRequest {
  id: string;
  helperId: string;
  requesterId: string;
  reason: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "RESOLVED";
  note: string | null;
  createdAt: string;
}

interface Props {
  projectId: string;
  taskId: string;
  currentUserId: string;
  organizationId: string;
}

const statusColors: Record<string, string> = {
  PENDING: "var(--status-warning)",
  ACCEPTED: "var(--status-success)",
  DECLINED: "var(--status-danger)",
  RESOLVED: "var(--text-muted)",
};

export function AssistanceRequestButton({ projectId, taskId, currentUserId }: Props) {
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [requests, setRequests] = useState<AssistanceRequest[]>([]);
  const [helperId, setHelperId] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/tasks/${taskId}/assistance`)
      .then((r) => r.json())
      .then(setRequests)
      .catch(() => {});
    fetch("/api/people")
      .then((r) => r.json())
      .then((data) => setMembers(Array.isArray(data.members) ? data.members : data))
      .catch(() => {});
  }, [projectId, taskId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!helperId || !reason.trim()) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/projects/${projectId}/tasks/${taskId}/assistance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ helperId, reason: reason.trim() }),
    });
    setSaving(false);
    if (res.ok) {
      const created = await res.json();
      setRequests((prev) => [created, ...prev]);
      setHelperId("");
      setReason("");
      setShowForm(false);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to send request");
    }
  }

  async function updateStatus(requestId: string, status: "ACCEPTED" | "DECLINED" | "RESOLVED") {
    const res = await fetch(`/api/projects/${projectId}/tasks/${taskId}/assistance`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, status }),
    });
    if (res.ok) {
      const updated = await res.json();
      setRequests((prev) => prev.map((r) => (r.id === requestId ? updated : r)));
    }
  }

  return (
    <div className="border border-[var(--border)] rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-bg)] transition-colors"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[var(--text-muted)]" />
          Assistance Requests ({requests.length})
        </span>
        {open ? <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" /> : <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />}
      </button>

      {open && (
        <div className="border-t border-[var(--border)] p-4 space-y-3">
          {requests.map((r) => (
            <div key={r.id} className="flex items-start justify-between gap-3 p-3 rounded-lg bg-[var(--surface-bg)]">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[var(--text-primary)]">{r.reason}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className="text-xs font-medium px-1.5 py-0.5 rounded"
                    style={{ color: statusColors[r.status], backgroundColor: `${statusColors[r.status]}20` }}
                  >
                    {r.status}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {r.note && <p className="text-xs text-[var(--text-muted)] mt-1">{r.note}</p>}
              </div>
              {r.status === "PENDING" && r.helperId === currentUserId && (
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => updateStatus(r.id, "ACCEPTED")}
                    className="p-1.5 rounded-md hover:bg-[var(--status-success)]20 text-[var(--status-success)] transition-colors"
                    title="Accept"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => updateStatus(r.id, "DECLINED")}
                    className="p-1.5 rounded-md hover:bg-[var(--status-danger)]20 text-[var(--status-danger)] transition-colors"
                    title="Decline"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {r.status === "ACCEPTED" && (r.helperId === currentUserId || r.requesterId === currentUserId) && (
                <button
                  onClick={() => updateStatus(r.id, "RESOLVED")}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  Resolve
                </button>
              )}
            </div>
          ))}

          {!showForm ? (
            <Button size="sm" variant="outline" onClick={() => setShowForm(true)} className="w-full">
              Request help
            </Button>
          ) : (
            <form onSubmit={submit} className="space-y-2 p-3 border border-[var(--border)] rounded-lg">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Who can help?</label>
                <select
                  value={helperId}
                  onChange={(e) => setHelperId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[var(--border)] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                  required
                >
                  <option value="">Select a team member…</option>
                  {members
                    .filter((m) => m.userId !== currentUserId)
                    .map((m) => (
                      <option key={m.id} value={m.userId}>
                        {m.user.name ?? m.user.email}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Reason *</label>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe what help is needed…"
                  required
                />
              </div>
              {error && <p className="text-xs text-[var(--status-danger)]">{error}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving || !helperId || !reason.trim()}>
                  {saving ? "Sending…" : "Send request"}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
