import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { PeopleFilters } from "@/components/people/people-filters";
import { PeopleTabNav } from "@/components/people/people-tab-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/utils";

interface PageProps {
  searchParams: Promise<{ q?: string; departmentId?: string; roleId?: string }>;
}

export default async function PeoplePage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const q = sp.q ?? undefined;
  const departmentId = sp.departmentId ?? undefined;
  const roleId = sp.roleId ?? undefined;

  const activeMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!activeMember) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const orgId = activeMember.organizationId;

  const [allOrgMembers, departments, roles] = await Promise.all([
    prisma.organizationMember.findMany({
      where: {
        organizationId: orgId,
        ...(departmentId ? { departmentId } : {}),
        ...(roleId ? { roleId } : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        role: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { joinedAt: "desc" },
    }),
    prisma.department.findMany({ where: { organizationId: orgId }, orderBy: { name: "asc" } }),
    prisma.orgRole.findMany({ where: { organizationId: orgId }, orderBy: { name: "asc" } }),
  ]);

  // Text search in-memory (avoids mode:"insensitive" issues with PG adapter on nullable fields)
  const members = q
    ? allOrgMembers.filter(
        (m) =>
          m.user.name?.toLowerCase().includes(q.toLowerCase()) ||
          m.user.email.toLowerCase().includes(q.toLowerCase()),
      )
    : allOrgMembers;

  // Workload: fetch tasks only for active members in this filtered set
  const activeIds = members.filter((m) => m.status === "ACTIVE").map((m) => m.id);
  const activeTasks = activeIds.length > 0
    ? await prisma.task.findMany({
        where: {
          ownerMemberId: { in: activeIds },
          project: { organizationId: orgId },
          statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
        },
        select: { ownerMemberId: true, estimatedHours: true, dueDate: true },
        take: 500,
      })
    : [];

  const workloadMap = new Map<string, { taskCount: number; estimatedHours: number; overdueCount: number }>();
  for (const t of activeTasks) {
    if (!t.ownerMemberId) continue;
    const e = workloadMap.get(t.ownerMemberId) ?? { taskCount: 0, estimatedHours: 0, overdueCount: 0 };
    e.taskCount += 1;
    e.estimatedHours += Number(t.estimatedHours ?? 0);
    if (t.dueDate && new Date(t.dueDate) < new Date()) e.overdueCount += 1;
    workloadMap.set(t.ownerMemberId, e);
  }

  const membersWithWorkload = members.map((m) => {
    const cap = (m as { weeklyCapacityHours?: number }).weeklyCapacityHours ?? 40;
    const stats = workloadMap.get(m.id) ?? { taskCount: 0, estimatedHours: 0, overdueCount: 0 };
    const pct = cap > 0 ? Math.round((stats.estimatedHours / cap) * 100) : 0;
    return {
      ...m,
      taskCount: stats.taskCount,
      estimatedHours: stats.estimatedHours,
      utilizationPct: pct,
      isOverloaded: pct > 100 || stats.overdueCount > 2,
    };
  });

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">People</h1>
          <p className="page-subtitle">{members.length} member{members.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/people/invite">
            <Plus className="h-4 w-4 mr-1" />
            Invite Member
          </Link>
        </Button>
      </div>

      <PeopleTabNav />

      <PeopleFilters departments={departments} roles={roles} currentQ={q} />

      {members.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No members found</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Try adjusting your filters or invite someone new</p>
          <Button asChild size="sm">
            <Link href="/people/invite">Invite Member</Link>
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface-card)]">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="bg-[var(--surface-bg)]">
                <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">Member</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">Department</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide hidden md:table-cell">Title</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">Tasks</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide w-36">Utilization</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">Load</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {membersWithWorkload.map((m) => {
                const displayName = m.user.name ?? m.user.email;
                return (
                  <tr
                    key={m.id}
                    className="hover:bg-[var(--surface-bg)] transition-colors"
                  >
                    {/* Member */}
                    <td className="px-4 py-3">
                      <Link href={`/people/${m.id}`} className="flex items-center gap-3 group">
                        {m.user.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.user.avatarUrl}
                            alt={displayName}
                            className="h-8 w-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div
                            className="h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold text-white"
                            style={{ backgroundColor: "var(--brand-primary)" }}
                          >
                            {initials(displayName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors truncate leading-tight">
                            {displayName}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] truncate">{m.user.email}</p>
                        </div>
                      </Link>
                    </td>

                    {/* Department */}
                    <td className="px-4 py-3">
                      {m.department ? (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs bg-[var(--surface-bg)] text-[var(--text-muted)]">
                          {m.department.name}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">—</span>
                      )}
                    </td>

                    {/* Title */}
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-xs text-[var(--text-muted)] truncate block max-w-[180px]">
                        {m.positionTitle ?? "—"}
                      </span>
                    </td>

                    {/* Tasks */}
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm text-[var(--text-muted)]">{m.taskCount}</span>
                    </td>

                    {/* Utilization bar */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-bg)] overflow-hidden min-w-[60px]">
                          <div
                            style={{
                              width: `${Math.min(m.utilizationPct, 100)}%`,
                              background:
                                m.utilizationPct > 100
                                  ? "#dc2626"
                                  : m.utilizationPct > 80
                                  ? "#d97706"
                                  : "#16a34a",
                              height: "100%",
                              borderRadius: 3,
                            }}
                          />
                        </div>
                        <span className="text-xs text-[var(--text-muted)] w-9 text-right shrink-0">
                          {m.utilizationPct}%
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3 text-center">
                      {m.status !== "ACTIVE" ? (
                        <Badge variant="muted" className="capitalize">{m.status.toLowerCase()}</Badge>
                      ) : m.isOverloaded ? (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-red-50 text-red-600">Overloaded</span>
                      ) : (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-green-50 text-green-700">OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
