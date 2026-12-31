import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { MemberCard } from "@/components/people/member-card";
import { PeopleFilters } from "@/components/people/people-filters";
import { PeopleTabNav } from "@/components/people/people-tab-nav";
import { Button } from "@/components/ui/button";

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

  const [allOrgMembers, departments, roles, allMembers] = await Promise.all([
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
    prisma.department.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    }),
    prisma.orgRole.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    }),
    prisma.organizationMember.findMany({
      where: { organizationId: orgId, status: "ACTIVE" },
      select: { id: true, weeklyCapacityHours: true, user: { select: { name: true, email: true } } },
    }),
  ]);

  // Apply text search in-memory (avoids mode:"insensitive" on nullable relation fields with PG adapter)
  const members = q
    ? allOrgMembers.filter(
        (m) =>
          m.user.name?.toLowerCase().includes(q.toLowerCase()) ||
          m.user.email.toLowerCase().includes(q.toLowerCase()),
      )
    : allOrgMembers;

  // Workload aggregation
  const allMemberIds = allMembers.map((m) => m.id);
  const activeTasks = await prisma.task.findMany({
    where: {
      ownerMemberId: { in: allMemberIds },
      project: { organizationId: orgId },
      statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
    },
    select: { ownerMemberId: true, estimatedHours: true, dueDate: true },
    take: 100,
  });
  const workloadMap = new Map<string, { taskCount: number; estimatedHours: number; overdueCount: number }>();
  for (const t of activeTasks) {
    if (!t.ownerMemberId) continue;
    const e = workloadMap.get(t.ownerMemberId) ?? { taskCount: 0, estimatedHours: 0, overdueCount: 0 };
    e.taskCount += 1;
    e.estimatedHours += Number(t.estimatedHours ?? 0);
    if (t.dueDate && new Date(t.dueDate) < new Date()) e.overdueCount += 1;
    workloadMap.set(t.ownerMemberId, e);
  }
  const workloadRows = allMembers.map((m) => {
    const cap = m.weeklyCapacityHours ?? 40;
    const stats = workloadMap.get(m.id) ?? { taskCount: 0, estimatedHours: 0, overdueCount: 0 };
    const pct = cap > 0 ? Math.round((stats.estimatedHours / cap) * 100) : 0;
    return { id: m.id, name: m.user.name ?? m.user.email, taskCount: stats.taskCount, estimatedHours: stats.estimatedHours, utilizationPct: pct, isOverloaded: pct > 100 || stats.overdueCount > 2 };
  }).sort((a, b) => b.utilizationPct - a.utilizationPct);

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

      <PeopleFilters
        departments={departments}
        roles={roles}
        currentQ={q}
      />

      {members.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No members found</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Try adjusting your filters or invite someone new</p>
          <Button asChild size="sm">
            <Link href="/people/invite">Invite Member</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <MemberCard
              key={m.id}
              id={m.id}
              name={m.user.name}
              email={m.user.email}
              avatarUrl={m.user.avatarUrl}
              roleName={m.role.name}
              departmentName={m.department?.name}
              positionTitle={m.positionTitle}
              status={m.status}
            />
          ))}
        </div>
      )}

      {/* Workload / Capacity */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Workload &amp; Capacity</h2>
        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface-card)]">
        <div className="min-w-[520px] divide-y divide-[var(--border)]">
          <div className="grid grid-cols-[1fr_80px_100px_120px_80px] gap-0 px-5 py-3 bg-[var(--surface-bg)]">
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">Member</span>
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide text-right">Tasks</span>
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide text-right">Est. Hours</span>
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide px-2">Utilization</span>
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide text-center">Status</span>
          </div>
          {workloadRows.map((row) => (
            <div key={row.id} className="grid grid-cols-[1fr_80px_100px_120px_80px] gap-0 px-5 py-3 items-center">
              <span className="text-sm text-[var(--text-primary)] truncate">{row.name}</span>
              <span className="text-sm text-[var(--text-muted)] text-right">{row.taskCount}</span>
              <span className="text-sm text-[var(--text-muted)] text-right">{row.estimatedHours}h</span>
              <div className="px-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-bg)] overflow-hidden">
                    <div
                      style={{
                        width: `${Math.min(row.utilizationPct, 100)}%`,
                        background: row.utilizationPct > 100 ? "#dc2626" : row.utilizationPct > 80 ? "#d97706" : "#16a34a",
                        height: "100%",
                        borderRadius: 3,
                      }}
                    />
                  </div>
                  <span className="text-xs text-[var(--text-muted)] w-10 text-right">{row.utilizationPct}%</span>
                </div>
              </div>
              <div className="flex justify-center">
                {row.isOverloaded ? (
                  <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-red-50 text-red-600">Overloaded</span>
                ) : (
                  <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-green-50 text-green-700">OK</span>
                )}
              </div>
            </div>
          ))}
        </div>
        </div>
      </div>
    </div>
  );
}
