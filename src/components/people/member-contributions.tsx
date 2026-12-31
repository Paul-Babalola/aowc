"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Flag } from "lucide-react";

interface TaskItem {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  completedAt: string | null;
  estimatedHours: number | null;
  actualHours: number | null;
  project: { id: string; name: string };
}

interface ContributionItem {
  id: string;
  note: string | null;
  addedAt: string;
  task: {
    id: string;
    title: string;
    status: string;
    completedAt: string | null;
    project: { id: string; name: string };
  };
}

interface Data {
  ownedTasks: TaskItem[];
  contributions: ContributionItem[];
}

function statusVariant(s: string): "success" | "info" | "warning" | "muted" {
  if (s === "done" || s === "completed") return "success";
  if (s === "in_progress") return "info";
  if (s === "in_review") return "warning";
  return "muted";
}

function priorityVariant(p: string): "danger" | "warning" | "info" | "muted" {
  if (p === "CRITICAL") return "danger";
  if (p === "HIGH") return "warning";
  if (p === "MEDIUM") return "info";
  return "muted";
}

interface DisputeState {
  taskId: string;
  role: "OWNER" | "CONTRIBUTOR";
}

export function MemberContributions({ memberId, currentUserId, memberUserId }: {
  memberId: string;
  currentUserId?: string;
  memberUserId?: string;
}) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [dispute, setDispute] = useState<DisputeState | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeSaving, setDisputeSaving] = useState(false);
  const [disputeSuccess, setDisputeSuccess] = useState<string | null>(null);
  const [disputeError, setDisputeError] = useState<string | null>(null);

  const isOwnProfile = currentUserId && memberUserId && currentUserId === memberUserId;

  useEffect(() => {
    fetch(`/api/people/${memberId}/contributions`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [memberId]);

  async function submitDispute() {
    if (!dispute || !disputeReason.trim()) return;
    setDisputeSaving(true);
    setDisputeError(null);
    const res = await fetch(`/api/people/${memberId}/contributions/dispute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: dispute.taskId, role: dispute.role, reason: disputeReason.trim() }),
    });
    setDisputeSaving(false);
    if (res.ok) {
      setDisputeSuccess(`Dispute submitted for review by administrators.`);
      setDispute(null);
      setDisputeReason("");
    } else {
      const data = await res.json().catch(() => ({}));
      setDisputeError(data.error ?? "Failed to submit dispute");
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-32 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
        <div className="h-32 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-[var(--text-muted)]">Failed to load contribution history.</p>;
  }

  const { ownedTasks, contributions } = data;

  return (
    <div className="space-y-5">
      <div className="flex gap-6 text-sm">
        <span className="text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--text-primary)]">{ownedTasks.length}</span> tasks owned
        </span>
        <span className="text-[var(--text-muted)]">
          <span className="font-semibold text-[var(--text-primary)]">{contributions.length}</span> contributions
        </span>
      </div>

      {disputeSuccess && (
        <div className="rounded-lg border border-[var(--status-success)] bg-[var(--status-success)]10 p-3 text-sm text-[var(--status-success)]">
          {disputeSuccess}
        </div>
      )}

      {/* Dispute inline form */}
      {dispute && (
        <div className="rounded-lg border border-[var(--border)] p-4 space-y-3 bg-[var(--surface-bg)]">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Dispute {dispute.role === "OWNER" ? "ownership" : "contribution"} record
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Explain why this record is inaccurate. Administrators will review your dispute.
          </p>
          <Input
            placeholder="Reason for dispute…"
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
          />
          {disputeError && <p className="text-xs text-[var(--status-danger)]">{disputeError}</p>}
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="outline" onClick={() => { setDispute(null); setDisputeReason(""); }}>Cancel</Button>
            <Button size="sm" disabled={disputeSaving || !disputeReason.trim()} onClick={submitDispute}>
              {disputeSaving ? "Submitting…" : "Submit dispute"}
            </Button>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Owned Tasks</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {ownedTasks.length === 0 ? (
            <p className="px-5 py-4 text-sm text-[var(--text-muted)]">No owned tasks.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th style={{ width: 140 }}>Project</th>
                  <th style={{ width: 120 }}>Status</th>
                  <th style={{ width: 100 }}>Priority</th>
                  <th style={{ width: 100, textAlign: "right" }}>Due</th>
                  {isOwnProfile && <th style={{ width: 48 }} />}
                </tr>
              </thead>
              <tbody>
                {ownedTasks.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <Link
                        href={`/projects/${t.project.id}/list`}
                        className="text-sm font-medium text-[var(--text-primary)] hover:underline"
                      >
                        {t.title}
                      </Link>
                    </td>
                    <td className="text-sm text-[var(--text-muted)]">{t.project.name}</td>
                    <td>
                      <Badge variant={statusVariant(t.status)}>
                        {t.status.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td>
                      <Badge variant={priorityVariant(t.priority)}>
                        {t.priority.charAt(0) + t.priority.slice(1).toLowerCase()}
                      </Badge>
                    </td>
                    <td className="text-right text-xs text-[var(--text-muted)]">
                      {t.dueDate ? new Date(t.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"}
                    </td>
                    {isOwnProfile && (
                      <td>
                        <button
                          onClick={() => setDispute({ taskId: t.id, role: "OWNER" })}
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-warning)] transition-colors"
                          title="Dispute this record"
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contributions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {contributions.length === 0 ? (
            <p className="px-5 py-4 text-sm text-[var(--text-muted)]">No contributions recorded.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th style={{ width: 160 }}>Project</th>
                  <th style={{ width: 120 }}>Status</th>
                  <th style={{ width: 120 }}>Note</th>
                  <th style={{ width: 100, textAlign: "right" }}>Added</th>
                  {isOwnProfile && <th style={{ width: 48 }} />}
                </tr>
              </thead>
              <tbody>
                {contributions.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link
                        href={`/projects/${c.task.project.id}/list`}
                        className="text-sm font-medium text-[var(--text-primary)] hover:underline"
                      >
                        {c.task.title}
                      </Link>
                    </td>
                    <td className="text-sm text-[var(--text-muted)]">{c.task.project.name}</td>
                    <td>
                      <Badge variant={statusVariant(c.task.status)}>
                        {c.task.status.replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="text-xs text-[var(--text-muted)] max-w-[120px]">
                      {c.note ?? "—"}
                    </td>
                    <td className="text-right text-xs text-[var(--text-muted)]">
                      {new Date(c.addedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </td>
                    {isOwnProfile && (
                      <td>
                        <button
                          onClick={() => setDispute({ taskId: c.task.id, role: "CONTRIBUTOR" })}
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-warning)] transition-colors"
                          title="Dispute this record"
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
