import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { PeopleTabNav } from "@/components/people/people-tab-nav";
import { WorkloadAlertBanner } from "@/components/people/workload-alert-banner";

export default async function WorkloadPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const activeMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!activeMember) {
    return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;
  }

  const orgId = activeMember.organizationId;

  const members = await prisma.organizationMember.findMany({
    where: { organizationId: orgId, status: "ACTIVE" },
    include: {
      user: { select: { name: true, email: true } },
      role: { select: { name: true } },
      department: { select: { name: true } },
      ownedTasks: {
        where: { project: { organizationId: orgId } },
        select: { id: true, statusCategory: true, dueDate: true, priority: true },
      },
    },
    orderBy: { joinedAt: "asc" },
  });

  const OVERLOAD_THRESHOLD = 10;

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">People</h1>
          <p className="page-subtitle">{members.length} active member{members.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/people/invite">Invite Member</Link>
        </Button>
      </div>

      <PeopleTabNav />

      <WorkloadAlertBanner />

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Member</th>
              <th style={{ width: 140 }}>Role</th>
              <th style={{ width: 120 }}>Department</th>
              <th style={{ width: 80 }}>Active</th>
              <th style={{ width: 80 }}>Backlog</th>
              <th style={{ width: 80 }}>Total</th>
              <th style={{ width: 220 }}>Load</th>
            </tr>
          </thead>
          <tbody>
            {members.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "48px 16px", color: "var(--text-muted)" }}>
                  No members found.
                </td>
              </tr>
            ) : (
              members.map((m) => {
                const activeTasks = m.ownedTasks.filter((t) => t.statusCategory === "ACTIVE").length;
                const backlogTasks = m.ownedTasks.filter((t) => t.statusCategory === "NOT_STARTED").length;
                const totalTasks = m.ownedTasks.length;
                const loadPct = Math.min(100, Math.round((activeTasks / OVERLOAD_THRESHOLD) * 100));
                const overloaded = activeTasks > OVERLOAD_THRESHOLD;
                const critical = m.ownedTasks.filter((t) => t.priority === "CRITICAL" && t.statusCategory === "ACTIVE").length;

                return (
                  <tr key={m.id}>
                    <td>
                      <Link
                        href={`/people/${m.id}`}
                        className="text-sm font-medium text-[var(--text-primary)] hover:underline"
                      >
                        {m.user.name ?? m.user.email}
                      </Link>
                      {critical > 0 && (
                        <span className="ml-2 text-xs text-[var(--status-danger)] font-medium">
                          {critical} critical
                        </span>
                      )}
                    </td>
                    <td className="text-sm text-[var(--text-muted)]">{m.role.name}</td>
                    <td className="text-sm text-[var(--text-muted)]">{m.department?.name ?? "—"}</td>
                    <td>
                      <span className="text-sm font-medium text-[var(--text-primary)]">{activeTasks}</span>
                    </td>
                    <td>
                      <span className="text-sm text-[var(--text-muted)]">{backlogTasks}</span>
                    </td>
                    <td>
                      <span className="text-sm text-[var(--text-muted)]">{totalTasks}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-[var(--surface-bg)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${loadPct}%`,
                              backgroundColor: overloaded
                                ? "var(--status-danger)"
                                : loadPct > 70
                                ? "var(--status-warning)"
                                : "var(--status-success)",
                            }}
                          />
                        </div>
                        <span
                          className="text-xs font-medium shrink-0 w-8 text-right"
                          style={{
                            color: overloaded
                              ? "var(--status-danger)"
                              : loadPct > 70
                              ? "var(--status-warning)"
                              : "var(--text-muted)",
                          }}
                        >
                          {loadPct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        Load is calculated from active tasks against a threshold of {OVERLOAD_THRESHOLD} tasks.
      </p>
    </div>
  );
}
