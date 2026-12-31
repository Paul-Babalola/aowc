import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function priorityVariant(p: string): "muted" | "info" | "warning" | "danger" {
  if (p === "LOW") return "muted";
  if (p === "HIGH") return "warning";
  if (p === "CRITICAL") return "danger";
  return "info";
}

function fmtDate(d: Date | null | undefined) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function isOverdue(d: Date | null | undefined) {
  if (!d) return false;
  return new Date(d) < new Date();
}

type TaskRow = {
  id: string;
  title: string;
  statusCategory: string;
  status: string;
  priority: string;
  dueDate: Date | null;
  project: { id: string; name: string };
};

function TaskTable({ tasks, label }: { tasks: TaskRow[]; label: string }) {
  if (tasks.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide mb-2 px-1">
        {label} ({tasks.length})
      </h3>
      <table className="data-table">
        <thead>
          <tr>
            <th>Task</th>
            <th>Project</th>
            <th style={{ width: 100 }}>Priority</th>
            <th style={{ width: 90 }}>Status</th>
            <th style={{ width: 90, textAlign: "right" }}>Due</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const overdue = isOverdue(task.dueDate) && task.statusCategory !== "COMPLETED";
            return (
              <tr key={task.id}>
                <td>
                  <Link
                    href={`/projects/${task.project.id}/list`}
                    className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] transition-colors"
                  >
                    {task.title}
                  </Link>
                </td>
                <td className="text-sm text-[var(--text-muted)]">{task.project.name}</td>
                <td>
                  <Badge variant={priorityVariant(task.priority)}>
                    {task.priority.charAt(0) + task.priority.slice(1).toLowerCase()}
                  </Badge>
                </td>
                <td>
                  <Badge variant="muted">
                    {task.status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                  </Badge>
                </td>
                <td style={{ textAlign: "right" }}>
                  {task.dueDate ? (
                    <span
                      className="text-xs"
                      style={{ color: overdue ? "var(--status-danger)" : "var(--text-muted)" }}
                    >
                      {fmtDate(task.dueDate)}
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--text-muted)]">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function MyWorkPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { id: true, organizationId: true },
  });
  if (!member) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const [myTasks, myBlockers, myContributions] = await Promise.all([
    prisma.task.findMany({
      where: { project: { organizationId: member.organizationId }, ownerMemberId: member.id },
      include: { project: { select: { id: true, name: true } } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      take: 50,
    }),
    prisma.blocker.findMany({
      where: {
        OR: [
          { project: { organizationId: member.organizationId } },
          { task: { project: { organizationId: member.organizationId } } },
        ],
        ownerId: member.id,
        status: { not: "RESOLVED" },
      },
      include: {
        task: { select: { id: true, title: true, projectId: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.taskContributor.findMany({
      where: { userId: user.id },
      include: {
        task: { select: { id: true, title: true, projectId: true, project: { select: { name: true } } } },
      },
      orderBy: { addedAt: "desc" },
      take: 10,
    }),
  ]);

  const inProgress = myTasks.filter((t) => t.statusCategory === "ACTIVE");
  const todo = myTasks.filter((t) => t.statusCategory === "NOT_STARTED");
  const inReview = myTasks.filter((t) => t.statusCategory === "WAITING");
  const other = myTasks.filter(
    (t) => !["ACTIVE", "NOT_STARTED", "WAITING"].includes(t.statusCategory)
  );


  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Work</h1>
          <p className="page-subtitle">{myTasks.length} task{myTasks.length !== 1 ? "s" : ""} assigned to you</p>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4">
          <p className="text-xs text-[var(--text-muted)] mb-1">Total tasks</p>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">{myTasks.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-[var(--text-muted)] mb-1">Active blockers</p>
          <p className="text-2xl font-semibold" style={{ color: myBlockers.length > 0 ? "var(--status-danger)" : "var(--text-primary)" }}>
            {myBlockers.length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-[var(--text-muted)] mb-1">Contributions</p>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">{myContributions.length}</p>
        </div>
      </div>

      {/* Tasks */}
      <Card>
        <CardHeader>
          <CardTitle>My Tasks</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {myTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm text-[var(--text-muted)]">No tasks assigned to you yet.</p>
            </div>
          ) : (
            <div className="space-y-6 p-4 overflow-x-auto">
              <TaskTable tasks={inProgress} label="In Progress" />
              <TaskTable tasks={inReview} label="In Review" />
              <TaskTable tasks={todo} label="To Do" />
              <TaskTable tasks={other} label="Other" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Blockers */}
      {myBlockers.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--status-danger)]" />
              <CardTitle>Active Blockers</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Context</th>
                    <th style={{ width: 110 }}>Status</th>
                    <th style={{ width: 90, textAlign: "right" }}>Due</th>
                  </tr>
                </thead>
                <tbody>
                  {myBlockers.map((b) => (
                    <tr key={b.id}>
                      <td className="text-sm font-medium text-[var(--text-primary)]">{b.title}</td>
                      <td className="text-sm text-[var(--text-muted)]">
                        {b.task?.title ?? b.project?.name ?? "—"}
                      </td>
                      <td>
                        <Badge variant={b.status === "OPEN" ? "danger" : b.status === "IN_PROGRESS" ? "warning" : "muted"}>
                          {b.status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                        </Badge>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className="text-xs text-[var(--text-muted)]">{fmtDate(b.dueDate) ?? "—"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Contributions */}
      {myContributions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Contributions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {myContributions.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-1.5 border-b border-[var(--border)] last:border-0">
                  <div>
                    <Link
                      href={`/projects/${c.task.projectId}/list`}
                      className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] transition-colors"
                    >
                      {c.task.title}
                    </Link>
                    <p className="text-xs text-[var(--text-muted)]">{c.task.project?.name}</p>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    {new Date(c.addedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
