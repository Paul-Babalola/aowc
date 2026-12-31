"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AccessRequest {
  id: string;
  resourceType: string;
  resourceId: string;
  reason: string;
  duration: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "REVOKED";
  createdAt: string;
  expiresAt: string | null;
  requester: { id: string; name: string | null; email: string };
}

function statusVariant(s: string): "warning" | "success" | "danger" | "muted" {
  if (s === "PENDING") return "warning";
  if (s === "APPROVED") return "success";
  if (s === "REJECTED" || s === "REVOKED") return "danger";
  return "muted";
}

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function AccessRequestsPage() {
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("ALL");

  const load = useCallback(() => {
    setLoading(true);
    const qs = filter !== "ALL" ? `?status=${filter}` : "";
    fetch(`/api/settings/access-requests${qs}`)
      .then((r) => r.json())
      .then((data) => setRequests(Array.isArray(data) ? data : []))
      .catch(() => setRequests([]))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  async function handleDecision(id: string, status: "APPROVED" | "REJECTED") {
    setActing(id);
    try {
      const res = await fetch(`/api/settings/access-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) load();
    } finally {
      setActing(null);
    }
  }

  async function handleRevoke(id: string) {
    setActing(id);
    try {
      const res = await fetch(`/api/settings/access-requests/${id}/revoke`, { method: "POST" });
      if (res.ok) load();
    } finally {
      setActing(null);
    }
  }

  const FILTERS: Array<typeof filter> = ["ALL", "PENDING", "APPROVED", "REJECTED"];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Access Requests</h2>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">
          Review requests for sensitive data access
        </p>
      </div>

      <div className="flex gap-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={[
              "px-3 h-7 rounded-md text-xs font-medium transition-colors",
              filter === f
                ? "bg-[var(--brand-primary)] text-white"
                : "bg-[var(--surface-bg)] text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            {f.charAt(0) + f.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>Requester</th>
                <th style={{ width: 120 }}>Resource</th>
                <th>Reason</th>
                <th style={{ width: 80 }}>Duration</th>
                <th style={{ width: 100 }}>Date</th>
                <th style={{ width: 120 }}>Expires</th>
                <th style={{ width: 100 }}>Status</th>
                <th style={{ width: 160 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{ textAlign: "center", padding: "48px 16px", color: "var(--text-muted)" }}
                  >
                    No access requests found.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {r.requester.name ?? r.requester.email}
                      </span>
                      <span className="block text-xs text-[var(--text-muted)]">{r.requester.email}</span>
                    </td>
                    <td className="text-xs text-[var(--text-muted)]">
                      {r.resourceType}
                    </td>
                    <td className="text-sm text-[var(--text-muted)] max-w-xs">
                      <span className="line-clamp-2">{r.reason}</span>
                    </td>
                    <td className="text-sm text-[var(--text-muted)]">
                      {r.duration ? `${r.duration}d` : "—"}
                    </td>
                    <td className="text-xs text-[var(--text-muted)]">
                      {fmt(r.createdAt)}
                    </td>
                    <td className="text-xs text-[var(--text-muted)]">
                      {r.expiresAt ? fmt(r.expiresAt) : "—"}
                    </td>
                    <td>
                      <Badge variant={statusVariant(r.status)}>
                        {r.status.charAt(0) + r.status.slice(1).toLowerCase()}
                      </Badge>
                    </td>
                    <td>
                      {r.status === "PENDING" ? (
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={acting === r.id}
                            onClick={() => handleDecision(r.id, "APPROVED")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={acting === r.id}
                            onClick={() => handleDecision(r.id, "REJECTED")}
                          >
                            Deny
                          </Button>
                        </div>
                      ) : r.status === "APPROVED" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={acting === r.id}
                          onClick={() => handleRevoke(r.id)}
                          style={{ color: "var(--status-danger)" }}
                        >
                          Revoke
                        </Button>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
