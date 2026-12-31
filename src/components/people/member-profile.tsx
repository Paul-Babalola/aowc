"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/utils";
import { MemberContributions } from "@/components/people/member-contributions";

interface Role { id: string; name: string }
interface Department { id: string; name: string }
interface Team { id: string; name: string }

interface MemberProfileProps {
  id: string;
  name?: string | null;
  email: string;
  avatarUrl?: string | null;
  roleName?: string;
  roleId?: string;
  departmentName?: string | null;
  departmentId?: string | null;
  positionTitle?: string | null;
  status: string;
  joinedAt: string;
  team?: Team | null;
  roles: Role[];
  departments: Department[];
  memberUserId?: string;
  currentUserId?: string;
}

export function MemberProfile({
  id,
  name,
  email,
  avatarUrl,
  roleName,
  roleId,
  departmentName,
  departmentId,
  positionTitle,
  status,
  joinedAt,
  team,
  roles,
  departments,
  memberUserId,
  currentUserId,
}: MemberProfileProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"profile" | "contributions">("profile");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayName = name ?? email;

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const data = new FormData(e.currentTarget);
    const body = {
      positionTitle: data.get("positionTitle") || null,
      roleId: data.get("roleId") || undefined,
      departmentId: data.get("departmentId") || null,
    };

    try {
      const res = await fetch(`/api/people/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error ?? "Failed to update");
        return;
      }

      setEditing(false);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  const TABS = [
    { key: "profile" as const, label: "Profile" },
    { key: "contributions" as const, label: "Contributions" },
  ];

  return (
    <div className="space-y-6">
      {/* Avatar + name */}
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt={displayName} className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <div
            className="h-16 w-16 rounded-full flex items-center justify-center text-xl font-bold text-white"
            style={{ backgroundColor: "var(--brand-primary)" }}
          >
            {initials(displayName)}
          </div>
        )}
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">{displayName}</h2>
          <p className="text-sm text-[var(--text-muted)]">{email}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--border)]">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={[
              "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              tab === key
                ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Profile tab */}
      {tab === "profile" && (
        <>
          {editing ? (
            <form onSubmit={handleSave} className="space-y-4 max-w-md">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Position title</label>
                <input
                  name="positionTitle"
                  defaultValue={positionTitle ?? ""}
                  className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm bg-white text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Role</label>
                <select
                  name="roleId"
                  defaultValue={roleId}
                  className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm bg-white text-[var(--text-primary)]"
                >
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Department</label>
                <select
                  name="departmentId"
                  defaultValue={departmentId ?? ""}
                  className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm bg-white text-[var(--text-primary)]"
                >
                  <option value="">None</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={loading}>{loading ? "Saving…" : "Save"}</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </form>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 space-y-3 max-w-md">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Profile</h3>
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Status</dt>
                  <dd><Badge variant={status === "ACTIVE" ? "success" : "muted"} className="capitalize">{status.toLowerCase()}</Badge></dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Role</dt>
                  <dd className="text-[var(--text-primary)]">{roleName ?? "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Department</dt>
                  <dd className="text-[var(--text-primary)]">{departmentName ?? "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Position</dt>
                  <dd className="text-[var(--text-primary)]">{positionTitle ?? "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Team</dt>
                  <dd className="text-[var(--text-primary)]">{team?.name ?? "—"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-muted)]">Joined</dt>
                  <dd className="text-[var(--text-primary)]">
                    {new Date(joinedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </>
      )}

      {/* Contributions tab */}
      {tab === "contributions" && (
        <MemberContributions
          memberId={id}
          currentUserId={currentUserId}
          memberUserId={memberUserId}
        />
      )}
    </div>
  );
}
