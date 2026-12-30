import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { StatTile } from "@/components/reports/stat-tile";
import { ProgressBar } from "@/components/reports/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen } from "lucide-react";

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

export default async function ReportsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="p-8" style={{ color: "var(--text-muted)" }}>No organization found.</div>;

  const orgId = member.organizationId;
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [
    totalProjects,
    tasksCompletedThisMonth,
    activeWorkflowRuns,
    totalTasks,
    doneTasks,
    projectsWithTasks,
    taskStatusCounts,
    recentAudit,
  ] = await Promise.all([
    prisma.project.count({ where: { organizationId: orgId } }),
    prisma.task.count({
      where: { project: { organizationId: orgId }, status: "done", completedAt: { gte: monthStart } },
    }),
    prisma.workflowInstance.count({
      where: { definition: { organizationId: orgId }, status: "RUNNING" },
    }),
    prisma.task.count({ where: { project: { organizationId: orgId } } }),
    prisma.task.count({ where: { project: { organizationId: orgId }, status: "done" } }),
    prisma.project.findMany({
      where: { organizationId: orgId },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { tasks: true } } },
    }),
    prisma.task.groupBy({
      by: ["status"],
      where: { project: { organizationId: orgId } },
      _count: { status: true },
    }),
    prisma.auditLog.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { actor: { select: { name: true, email: true } } },
    }),
  ]);

  const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const statusOrder = ["backlog", "todo", "in_progress", "in_review", "done"];
  const statusColors: Record<string, string> = {
    backlog: "var(--text-muted)",
    todo: "var(--brand-primary)",
    in_progress: "var(--brand-accent)",
    in_review: "#f59e0b",
    done: "var(--status-success)",
  };
  const statusLabels: Record<string, string> = {
    backlog: "Backlog", todo: "To Do", in_progress: "In Progress", in_review: "In Review", done: "Done",
  };
  const totalTaskCount = taskStatusCounts.reduce((s, r) => s + r._count.status, 0) || 1;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>Reports</h1>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>Organization analytics at a glance</p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/reports/saved">
            <BookOpen className="h-4 w-4 mr-1" />
            Saved Reports
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatTile label="Total Projects" value={totalProjects} />
        <StatTile label="Tasks Completed" value={tasksCompletedThisMonth} sublabel="this month" />
        <StatTile label="Active Workflow Runs" value={activeWorkflowRuns} />
        <StatTile label="Avg Completion Rate" value={`${completionRate}%`} sublabel="all tasks" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl p-5 space-y-4" style={{ backgroundColor: "var(--surface-card)", border: "1px solid var(--border)" }}>
          <h2 className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Project Health</h2>
          <div className="space-y-3">
            {projectsWithTasks.map((p) => (
              <div key={p.id} className="space-y-1">
                <div className="flex items-center justify-between">
                  <Link href={`/projects/${p.id}`} className="text-sm font-medium hover:underline" style={{ color: "var(--text-primary)" }}>
                    {p.name}
                  </Link>
                  <div className="flex items-center gap-2">
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>{p._count.tasks} tasks</span>
                    <Badge variant={healthVariant(p.health)}>{healthLabel(p.health)}</Badge>
                  </div>
                </div>
                <ProgressBar
                  value={p.progress}
                  color={p.health === "ON_TRACK" ? "var(--status-success)" : p.health === "AT_RISK" ? "var(--status-warning)" : "var(--status-danger)"}
                />
              </div>
            ))}
            {projectsWithTasks.length === 0 && (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>No projects yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl p-5 space-y-4" style={{ backgroundColor: "var(--surface-card)", border: "1px solid var(--border)" }}>
          <h2 className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Task Status Breakdown</h2>
          <div className="space-y-3">
            {statusOrder.map((s) => {
              const row = taskStatusCounts.find((r) => r.status === s);
              const count = row?._count.status ?? 0;
              const pct = Math.round((count / totalTaskCount) * 100);
              return (
                <div key={s} className="space-y-1">
                  <div className="flex justify-between text-xs" style={{ color: "var(--text-muted)" }}>
                    <span>{statusLabels[s]}</span>
                    <span>{count} ({pct}%)</span>
                  </div>
                  <ProgressBar value={count} max={totalTaskCount} color={statusColors[s]} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-xl p-5 space-y-3" style={{ backgroundColor: "var(--surface-card)", border: "1px solid var(--border)" }}>
        <h2 className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Recent Activity Log</h2>
        {recentAudit.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>No audit records yet.</p>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {recentAudit.map((entry) => (
              <div key={entry.id} className="py-2 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                    {entry.actor?.name ?? entry.actor?.email ?? "System"}
                  </span>
                  <span className="text-sm mx-1" style={{ color: "var(--text-muted)" }}>·</span>
                  <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                    {entry.action} {entry.resourceType}
                  </span>
                </div>
                <span className="text-xs shrink-0" style={{ color: "var(--text-muted)" }}>
                  {new Date(entry.createdAt).toLocaleString("en-US", {
                    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
