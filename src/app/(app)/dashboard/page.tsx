import React from "react";
import {
  FolderKanban,
  CheckSquare,
  AlertTriangle,
  GitBranch,
  Lightbulb,
  Clock,
} from "lucide-react";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// In a real implementation these would be fetched from the DB for the authenticated user/org
const kpis = [
  {
    label: "Active Projects",
    value: 12,
    icon: FolderKanban,
    iconColor: "#440066",
    trend: { value: 2, label: "+2 this month" },
  },
  {
    label: "Open Tasks",
    value: 84,
    icon: CheckSquare,
    iconColor: "#2563eb",
    trend: { value: -5, label: "−5 from last week" },
  },
  {
    label: "Open Blockers",
    value: 7,
    icon: AlertTriangle,
    iconColor: "#d97706",
    trend: { value: 7, label: "+7 this week" },
  },
  {
    label: "Active Workflows",
    value: 23,
    icon: GitBranch,
    iconColor: "#16a34a",
    trend: { value: 0, label: "No change" },
  },
  {
    label: "Pending Proposals",
    value: 5,
    icon: Lightbulb,
    iconColor: "#7c3aed",
    trend: { value: 5, label: "+5 this week" },
  },
  {
    label: "SLA Overdue",
    value: 3,
    icon: Clock,
    iconColor: "#dc2626",
    trend: { value: -1, label: "−1 from yesterday" },
  },
];

const recentTasks = [
  { title: "Review Q4 budget proposal", project: "Finance Review", status: "In Review", priority: "High", due: "Today" },
  { title: "Update onboarding workflow v3", project: "HR Operations", status: "In Progress", priority: "Medium", due: "Jan 3" },
  { title: "Define API contract for Slack integration", project: "Platform Engineering", status: "Backlog", priority: "High", due: "Jan 5" },
  { title: "Write handover notes for Alpha release", project: "Product Launch", status: "In Progress", priority: "Critical", due: "Dec 31" },
  { title: "Approve access request from Sarah Chen", project: "Governance", status: "Waiting", priority: "High", due: "Today" },
];

function priorityVariant(p: string) {
  if (p === "Critical") return "danger";
  if (p === "High") return "warning";
  if (p === "Medium") return "info";
  return "muted";
}

function statusVariant(s: string) {
  if (s === "Completed") return "success";
  if (s === "In Review" || s === "Waiting") return "warning";
  if (s === "In Progress") return "info";
  if (s === "Backlog") return "muted";
  return "outline";
}

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Overview</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Your organization at a glance
        </p>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => (
          <KpiTile key={kpi.label} {...kpi} className="col-span-1" />
        ))}
      </div>

      {/* Content row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* My tasks */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>My Priority Tasks</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="pb-2 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Task</th>
                    <th className="pb-2 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Status</th>
                    <th className="pb-2 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Priority</th>
                    <th className="pb-2 text-right text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTasks.map((task, i) => (
                    <tr key={i} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-bg)] transition-colors cursor-pointer">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[var(--text-primary)] line-clamp-1">{task.title}</div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">{task.project}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={statusVariant(task.status) as Parameters<typeof Badge>[0]["variant"]}>
                          {task.status}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={priorityVariant(task.priority) as Parameters<typeof Badge>[0]["variant"]}>
                          {task.priority}
                        </Badge>
                      </td>
                      <td className="py-3 text-right text-xs text-[var(--text-muted)]">{task.due}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
            <CardContent className="pt-0 space-y-3">
              {[
                { name: "Platform Engineering", health: "On Track", progress: 68 },
                { name: "Product Launch", health: "At Risk", progress: 42 },
                { name: "HR Operations", health: "On Track", progress: 81 },
                { name: "Finance Review", health: "Off Track", progress: 15 },
              ].map((p) => (
                <div key={p.name}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-[var(--text-primary)] line-clamp-1 flex-1 mr-2">{p.name}</span>
                    <Badge
                      variant={
                        p.health === "On Track"  ? "success" :
                        p.health === "At Risk"   ? "warning" : "danger"
                      }
                    >
                      {p.health}
                    </Badge>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--surface-bg)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${p.progress}%`,
                        backgroundColor:
                          p.health === "On Track"  ? "var(--status-success)" :
                          p.health === "At Risk"   ? "var(--status-warning)" : "var(--status-danger)",
                      }}
                    />
                  </div>
                  <p className="mt-0.5 text-right text-xs text-[var(--text-muted)]">{p.progress}%</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Open blockers */}
          <Card>
            <CardHeader>
              <CardTitle>Open Blockers</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-2">
              {[
                { title: "Waiting on legal sign-off", project: "Product Launch", severity: "High" },
                { title: "API rate limits exceeded", project: "Platform Engineering", severity: "Critical" },
                { title: "Resource gap in design", project: "Finance Review", severity: "Medium" },
              ].map((b, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-lg border border-[var(--border)] p-3 hover:bg-[var(--surface-bg)] cursor-pointer transition-colors"
                >
                  <span
                    className="mt-0.5 h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        b.severity === "Critical" ? "var(--status-danger)" :
                        b.severity === "High"     ? "var(--status-warning)" : "var(--status-info)",
                    }}
                    aria-label={b.severity}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-1">{b.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">{b.project}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
