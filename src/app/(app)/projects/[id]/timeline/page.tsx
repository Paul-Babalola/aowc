"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { ProjectHeader } from "@/components/projects/project-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, Clock, XCircle, AlertTriangle } from "lucide-react";

interface Project {
  id: string;
  name: string;
  status: string;
  health: string;
  progress: number;
  startDate?: string | null;
  targetDate?: string | null;
}

interface Milestone {
  id: string;
  title: string;
  dueDate?: string | null;
  status: string;
  _count?: { tasks: number };
}

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate?: string | null;
  startDate?: string | null;
  statusCategory: string;
}

function milestoneIcon(status: string) {
  if (status === "COMPLETED") return <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)]" />;
  if (status === "IN_PROGRESS") return <Clock className="h-3.5 w-3.5 text-[var(--status-info)]" />;
  if (status === "MISSED") return <XCircle className="h-3.5 w-3.5 text-[var(--status-danger)]" />;
  return <Circle className="h-3.5 w-3.5 text-[var(--text-muted)]" />;
}

function formatDate(d?: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

function daysFromNow(d?: string | null): number | null {
  if (!d) return null;
  return Math.round((new Date(d).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function dueBadge(daysLeft: number | null) {
  if (daysLeft === null) return null;
  if (daysLeft < 0) return <Badge variant="danger">{Math.abs(daysLeft)}d overdue</Badge>;
  if (daysLeft === 0) return <Badge variant="warning">Due today</Badge>;
  if (daysLeft <= 7) return <Badge variant="warning">{daysLeft}d left</Badge>;
  return <Badge variant="muted">{daysLeft}d left</Badge>;
}

function barWidth(start: string | null | undefined, end: string | null | undefined, rangeStart: Date, rangeEnd: Date): { left: string; width: string } {
  const total = rangeEnd.getTime() - rangeStart.getTime();
  if (total <= 0) return { left: "0%", width: "0%" };

  const s = start ? Math.max(new Date(start).getTime(), rangeStart.getTime()) : rangeStart.getTime();
  const e = end   ? Math.min(new Date(end).getTime(),   rangeEnd.getTime())   : rangeEnd.getTime();

  const left  = Math.max(0, ((s - rangeStart.getTime()) / total) * 100);
  const width = Math.max(1, ((e - s) / total) * 100);
  return { left: `${left.toFixed(1)}%`, width: `${Math.min(width, 100 - left).toFixed(1)}%` };
}

export default function TimelinePage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, msRes, taskRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/milestones`),
        fetch(`/api/projects/${id}/tasks`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      if (msRes.ok) setMilestones((await msRes.json()).milestones ?? []);
      if (taskRes.ok) setTasks(await taskRes.json());
      setLoading(false);
    }
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
        <div className="h-64 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
      </div>
    );
  }

  if (!project) return <p className="text-sm text-[var(--text-muted)]">Project not found.</p>;

  // Determine timeline range: earliest start to latest end across tasks + milestones
  const allDates = [
    project.startDate,
    project.targetDate,
    ...tasks.map((t) => t.startDate),
    ...tasks.map((t) => t.dueDate),
    ...milestones.map((m) => m.dueDate),
  ].filter(Boolean) as string[];

  const now = new Date();
  const rangeStart = allDates.length > 0
    ? new Date(Math.min(...allDates.map((d) => new Date(d).getTime()), now.getTime()))
    : new Date(now.getFullYear(), now.getMonth(), 1);
  const rangeEnd = allDates.length > 0
    ? new Date(Math.max(...allDates.map((d) => new Date(d).getTime()), now.getTime()))
    : new Date(now.getFullYear(), now.getMonth() + 3, 1);

  // Add a 5% pad on each side
  const pad = (rangeEnd.getTime() - rangeStart.getTime()) * 0.05;
  const paddedStart = new Date(rangeStart.getTime() - pad);
  const paddedEnd = new Date(rangeEnd.getTime() + pad);

  const todayLeft = `${Math.max(0, Math.min(100, ((now.getTime() - paddedStart.getTime()) / (paddedEnd.getTime() - paddedStart.getTime())) * 100)).toFixed(1)}%`;

  const activeTasks = tasks.filter((t) => t.statusCategory !== "COMPLETED" && t.statusCategory !== "CANCELLED");

  return (
    <div className="space-y-5">
      <ProjectHeader
        id={id}
        name={project.name}
        status={project.status}
        health={project.health}
        progress={project.progress}
        activeTab="timeline"
      />

      {/* Gantt-style bar chart */}
      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
          <div className="flex gap-4 text-xs text-[var(--text-muted)] mt-1">
            <span>{formatDate(project.startDate ?? paddedStart.toISOString())}</span>
            <span className="ml-auto">{formatDate(project.targetDate ?? paddedEnd.toISOString())}</span>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="relative overflow-x-auto">
            {/* Today line */}
            <div
              className="absolute top-0 bottom-0 w-px bg-[var(--brand-accent)] opacity-70 z-10"
              style={{ left: todayLeft }}
              aria-label="Today"
            />

            <div className="min-w-[600px]">
              {/* Project bar */}
              <div className="flex items-center gap-3 py-3 border-b border-[var(--border)]">
                <span className="w-44 shrink-0 text-xs font-semibold text-[var(--text-primary)] truncate">
                  {project.name}
                </span>
                <div className="flex-1 relative h-7 bg-[var(--surface-bg)] rounded-md">
                  {(() => {
                    const { left, width } = barWidth(project.startDate, project.targetDate, paddedStart, paddedEnd);
                    return (
                      <div
                        className="absolute top-1 bottom-1 rounded"
                        style={{ left, width, backgroundColor: "var(--brand-primary)", opacity: 0.25 }}
                      />
                    );
                  })()}
                </div>
              </div>

              {/* Milestone diamonds */}
              {milestones.map((m) => {
                const { left } = barWidth(m.dueDate, m.dueDate, paddedStart, paddedEnd);
                return (
                  <div key={m.id} className="flex items-center gap-3 py-2.5 border-b border-[var(--border)] last:border-0">
                    <span className="w-44 shrink-0 text-xs text-[var(--text-muted)] truncate flex items-center gap-1.5">
                      {milestoneIcon(m.status)} {m.title}
                    </span>
                    <div className="flex-1 relative h-7 bg-transparent">
                      <div
                        className="absolute top-1/2 -translate-y-1/2 h-3.5 w-3.5 rotate-45 border-2"
                        style={{
                          left,
                          borderColor: m.status === "COMPLETED" ? "var(--status-success)" :
                            m.status === "MISSED" ? "var(--status-danger)" : "var(--brand-primary)",
                          backgroundColor: m.status === "COMPLETED" ? "var(--status-success-bg)" : "white",
                        }}
                      />
                    </div>
                  </div>
                );
              })}

              {/* Task bars */}
              {activeTasks.slice(0, 20).map((t) => {
                const { left, width } = barWidth(t.startDate, t.dueDate, paddedStart, paddedEnd);
                const color = t.priority === "CRITICAL" ? "var(--status-danger)" :
                  t.priority === "HIGH" ? "var(--status-warning)" : "var(--status-info)";
                return (
                  <div key={t.id} className="flex items-center gap-3 py-2.5 border-b border-[var(--border)] last:border-0">
                    <span className="w-44 shrink-0 text-xs text-[var(--text-secondary)] truncate">
                      {t.title}
                    </span>
                    <div className="flex-1 relative h-6 bg-[var(--surface-bg)] rounded-md">
                      <div
                        className="absolute top-1 bottom-1 rounded"
                        style={{ left, width, backgroundColor: color, opacity: 0.55 }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Milestones detail list */}
      {milestones.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Milestones</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 px-0 pb-0">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Milestone</th>
                  <th>Status</th>
                  <th>Due</th>
                  <th style={{ textAlign: "right" }}>Time</th>
                </tr>
              </thead>
              <tbody>
                {milestones.map((m) => {
                  const days = daysFromNow(m.dueDate);
                  return (
                    <tr key={m.id}>
                      <td className="flex items-center gap-2">
                        {milestoneIcon(m.status)}
                        <span className="font-medium text-[var(--text-primary)]">{m.title}</span>
                      </td>
                      <td>
                        <Badge
                          variant={
                            m.status === "COMPLETED" ? "success" :
                            m.status === "MISSED" ? "danger" :
                            m.status === "IN_PROGRESS" ? "info" : "muted"
                          }
                        >
                          {m.status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="text-sm text-[var(--text-secondary)]">{formatDate(m.dueDate)}</td>
                      <td style={{ textAlign: "right" }}>{dueBadge(days)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Upcoming tasks without due dates warning */}
      {tasks.filter((t) => !t.dueDate && t.statusCategory !== "COMPLETED").length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-[var(--status-warning-bg)] bg-[var(--status-warning-bg)] p-3 text-sm text-[var(--status-warning-text)]">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            {tasks.filter((t) => !t.dueDate && t.statusCategory !== "COMPLETED").length} task
            {tasks.filter((t) => !t.dueDate && t.statusCategory !== "COMPLETED").length > 1 ? "s" : ""} have
            no due date and are not shown on the timeline.
          </span>
        </div>
      )}
    </div>
  );
}
