import { redirect } from "next/navigation";
import Link from "next/link";
import {
  FolderKanban,
  CheckSquare,
  AlertTriangle,
  GitBranch,
  Lightbulb,
  Clock,
  Users,
  UserCheck,
} from "lucide-react";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function priorityVariant(p: string): "danger" | "warning" | "info" | "muted" {
  if (p === "CRITICAL") return "danger";
  if (p === "HIGH") return "warning";
  if (p === "MEDIUM") return "info";
  return "muted";
}

function statusVariant(s: string): "success" | "warning" | "info" | "muted" | "outline" {
  if (s === "done" || s === "completed") return "success";
  if (s === "in_review") return "warning";
  if (s === "in_progress") return "info";
  return "muted";
}

function statusLabel(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function priorityLabel(p: string) {
  return p.charAt(0) + p.slice(1).toLowerCase();
}

function formatDue(date: Date | null | undefined): string {
  if (!date) return "—";
  const now = new Date();
  const d = new Date(date);
  const diffDays = Math.round((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`;
  if (diffDays <= 7) return `${diffDays}d`;
  return d.toLocaleDateString("en", { month: "short", day: "numeric" });
}

function healthVariant(h: string): "success" | "warning" | "danger" {
  if (h === "ON_TRACK") return "success";
  if (h === "AT_RISK") return "warning";
  return "danger";
}

function healthLabel(h: string) {
  if (h === "ON_TRACK") return "On Track";
  if (h === "AT_RISK") return "At Risk";
  return "Off Track";
}

export default async function DashboardPage() {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const { user, member } = ctx;
  const { id: memberId, organizationId: orgId } = member;

  const perms: string[] = (member.role.permissions as string[]) ?? [];
  const isAdmin = perms.includes("*") || perms.includes("MANAGE_ROLES");
  const isManager = isAdmin || perms.includes("PROPOSALS_APPROVE") || perms.includes("MANAGE_MEMBERS");

  // ── Shared: active projects, my tasks, project health ──────────────────────
  const [myTasks, projectHealth] = await Promise.all([
    prisma.task.findMany({
      where: {
        project: { organizationId: orgId },
        ownerMemberId: memberId,
        statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
      },
      orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
      take: 5,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        dueDate: true,
        project: { select: { id: true, name: true } },
      },
    }),
    prisma.project.findMany({
      where: { organizationId: orgId, status: "ACTIVE" },
      orderBy: { updatedAt: "desc" },
      take: 4,
      select: { id: true, name: true, health: true, progress: true },
    }),
  ]);

  const upcomingMilestones = await prisma.milestone.findMany({
    where: {
      project: { organizationId: orgId },
      status: { notIn: ["COMPLETED", "MISSED"] },
      dueDate: { gte: new Date(), lte: new Date(new Date().getTime() + 30 * 86400000) },
    },
    orderBy: { dueDate: "asc" },
    take: 5,
    select: {
      id: true,
      title: true,
      dueDate: true,
      status: true,
      project: { select: { id: true, name: true } },
    },
  });

  // ── Admin / Manager KPIs ───────────────────────────────────────────────────
  let activeProjects = 0;
  let openTaskCount = 0;
  let openBlockerCount = 0;
  let activeWorkflows = 0;
  let pendingProposals = 0;
  let overdueExceptions = 0;
  let activeMembers = 0;
  let pendingAccessRequests = 0;
  let openBlockers: { id: string; title: string; status: string; project: { id: string; name: string } | null }[] = [];

  if (isManager) {
    [
      activeProjects,
      openTaskCount,
      openBlockerCount,
      activeWorkflows,
      pendingProposals,
      overdueExceptions,
    ] = await Promise.all([
      prisma.project.count({ where: { organizationId: orgId, status: "ACTIVE" } }),
      prisma.task.count({
        where: { project: { organizationId: orgId }, statusCategory: { notIn: ["COMPLETED", "CANCELLED"] } },
      }),
      prisma.blocker.count({ where: { project: { organizationId: orgId }, status: "OPEN" } }),
      prisma.workflowInstance.count({ where: { definition: { organizationId: orgId }, status: "RUNNING" } }),
      prisma.proposal.count({ where: { organizationId: orgId, status: { in: ["SUBMITTED", "IN_REVIEW"] } } }),
      prisma.workflowException.count({
        where: { instance: { definition: { organizationId: orgId } }, status: "OPEN", dueDate: { lt: new Date() } },
      }),
    ]);

    openBlockers = await prisma.blocker.findMany({
      where: { project: { organizationId: orgId }, status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, status: true, project: { select: { id: true, name: true } } },
    });

    if (isAdmin) {
      [activeMembers, pendingAccessRequests] = await Promise.all([
        prisma.organizationMember.count({ where: { organizationId: orgId, status: "ACTIVE" } }),
        prisma.accessRequest.count({ where: { organizationId: orgId, status: "PENDING" } }),
      ]);
    }
  }

  // ── Contributor-only: my task count ───────────────────────────────────────
  let myOpenTaskCount = 0;
  let myOverdueTasks = 0;
  let myBlockerCount = 0;
  if (!isManager) {
    [myOpenTaskCount, myOverdueTasks, myBlockerCount] = await Promise.all([
      prisma.task.count({
        where: { project: { organizationId: orgId }, ownerMemberId: memberId, statusCategory: { notIn: ["COMPLETED", "CANCELLED"] } },
      }),
      prisma.task.count({
        where: {
          project: { organizationId: orgId },
          ownerMemberId: memberId,
          statusCategory: { notIn: ["COMPLETED", "CANCELLED"] },
          dueDate: { lt: new Date() },
        },
      }),
      prisma.blocker.count({
        where: { project: { organizationId: orgId }, status: "OPEN" },
      }),
    ]);
  }

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {greeting}, {user.name?.split(" ")[0] ?? "there"}
          </h1>
          <p className="page-subtitle">
            {isAdmin ? "Organization overview" : isManager ? "Team overview" : "Your workspace"}
          </p>
        </div>
      </div>

      {/* ── Admin KPIs ─────────────────────────────────────────────────────── */}
      {isAdmin && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-8">
          {[
            { label: "Active Projects", value: activeProjects, icon: FolderKanban, iconColor: "#440066" },
            { label: "Open Tasks", value: openTaskCount, icon: CheckSquare, iconColor: "#2563eb" },
            { label: "Open Blockers", value: openBlockerCount, icon: AlertTriangle, iconColor: "#d97706" },
            { label: "Active Workflows", value: activeWorkflows, icon: GitBranch, iconColor: "#16a34a" },
            { label: "Pending Proposals", value: pendingProposals, icon: Lightbulb, iconColor: "#7c3aed" },
            { label: "SLA Overdue", value: overdueExceptions, icon: Clock, iconColor: "#dc2626" },
            { label: "Active Members", value: activeMembers, icon: Users, iconColor: "#0891b2" },
            { label: "Access Requests", value: pendingAccessRequests, icon: UserCheck, iconColor: "#059669" },
          ].map((kpi) => (
            <KpiTile key={kpi.label} {...kpi} className="col-span-1" />
          ))}
        </div>
      )}

      {/* ── Manager KPIs (not admin) ───────────────────────────────────────── */}
      {isManager && !isAdmin && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          {[
            { label: "Active Projects", value: activeProjects, icon: FolderKanban, iconColor: "#440066" },
            { label: "Open Tasks", value: openTaskCount, icon: CheckSquare, iconColor: "#2563eb" },
            { label: "Open Blockers", value: openBlockerCount, icon: AlertTriangle, iconColor: "#d97706" },
            { label: "Active Workflows", value: activeWorkflows, icon: GitBranch, iconColor: "#16a34a" },
            { label: "Pending Proposals", value: pendingProposals, icon: Lightbulb, iconColor: "#7c3aed" },
            { label: "SLA Overdue", value: overdueExceptions, icon: Clock, iconColor: "#dc2626" },
          ].map((kpi) => (
            <KpiTile key={kpi.label} {...kpi} className="col-span-1" />
          ))}
        </div>
      )}

      {/* ── Contributor KPIs ──────────────────────────────────────────────── */}
      {!isManager && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "My Open Tasks", value: myOpenTaskCount, icon: CheckSquare, iconColor: "#2563eb" },
            { label: "Overdue", value: myOverdueTasks, icon: Clock, iconColor: "#dc2626" },
            { label: "My Blockers", value: myBlockerCount, icon: AlertTriangle, iconColor: "#d97706" },
          ].map((kpi) => (
            <KpiTile key={kpi.label} {...kpi} className="col-span-1" />
          ))}
        </div>
      )}

      {/* ── Main content ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* My tasks */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>My Priority Tasks</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 px-0 pb-0">
              {myTasks.length === 0 ? (
                <p className="px-4 py-8 text-sm text-center" style={{ color: "var(--text-muted)" }}>
                  No open tasks assigned to you.
                </p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Status</th>
                      <th>Priority</th>
                      <th style={{ textAlign: "right" }}>Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myTasks.map((task) => (
                      <tr key={task.id}>
                        <td>
                          <Link
                            href={`/projects/${task.project.id}/tasks/${task.id}`}
                            className="font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] transition-colors line-clamp-1"
                          >
                            {task.title}
                          </Link>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">{task.project.name}</div>
                        </td>
                        <td><Badge variant={statusVariant(task.status)}>{statusLabel(task.status)}</Badge></td>
                        <td><Badge variant={priorityVariant(task.priority)}>{priorityLabel(task.priority)}</Badge></td>
                        <td className="muted" style={{ textAlign: "right" }}>{formatDue(task.dueDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Project health */}
          <Card>
            <CardHeader>
              <CardTitle>Project Health</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3 mt-3">
              {projectHealth.length === 0 ? (
                <p className="text-sm text-center py-4" style={{ color: "var(--text-muted)" }}>
                  No active projects.
                </p>
              ) : (
                projectHealth.map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className="block group">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-[var(--text-primary)] line-clamp-1 flex-1 mr-2 group-hover:text-[var(--brand-primary)] transition-colors">
                        {p.name}
                      </span>
                      <Badge variant={healthVariant(p.health)}>{healthLabel(p.health)}</Badge>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--surface-bg)] overflow-hidden">
                      <div
                        role="progressbar"
                        aria-valuenow={p.progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${p.name} progress`}
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${p.progress}%`,
                          backgroundColor:
                            p.health === "ON_TRACK"
                              ? "var(--status-success)"
                              : p.health === "AT_RISK"
                                ? "var(--status-warning)"
                                : "var(--status-danger)",
                        }}
                      />
                    </div>
                    <p className="mt-0.5 text-right text-xs text-[var(--text-muted)]">{p.progress}%</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Upcoming milestones */}
          {upcomingMilestones.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Milestones</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2 mt-3">
                {upcomingMilestones.map((m) => (
                  <Link
                    key={m.id}
                    href={`/projects/${m.project.id}/milestones`}
                    className="block group"
                  >
                    <div className="flex items-start gap-2 rounded-lg border border-[var(--border)] p-3 hover:bg-[var(--surface-bg)] transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--brand-primary)] transition-colors">
                          {m.title}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">{m.project.name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-medium text-[var(--text-primary)]">{formatDue(m.dueDate)}</p>
                        <Badge variant={m.status === "IN_PROGRESS" ? "info" : "muted"} className="mt-0.5 text-[10px]">
                          {m.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Open blockers — only shown to manager/admin */}
          {isManager && openBlockers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Open Blockers</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2 mt-3">
                {openBlockers.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-start gap-3 rounded-lg border border-[var(--border)] p-3 hover:bg-[var(--surface-bg)] transition-colors"
                  >
                    <span
                      className="mt-0.5 h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          b.status === "ESCALATED"
                            ? "var(--status-danger)"
                            : b.status === "IN_PROGRESS"
                              ? "var(--status-warning)"
                              : "var(--status-info)",
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-1">{b.title}</p>
                      <p className="text-xs text-[var(--text-muted)]">{b.project?.name ?? "—"}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Access requests callout — admin only */}
          {isAdmin && pendingAccessRequests > 0 && (
            <Card>
              <CardContent className="py-4">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {pendingAccessRequests} pending access request{pendingAccessRequests !== 1 ? "s" : ""}
                </p>
                <Link
                  href="/people"
                  className="text-xs text-[var(--brand-primary)] hover:underline mt-1 inline-block"
                >
                  Review now →
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
