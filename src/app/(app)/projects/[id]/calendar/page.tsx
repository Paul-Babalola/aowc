"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProjectHeader } from "@/components/projects/project-header";
import { Button } from "@/components/ui/button";

interface Project {
  id: string;
  name: string;
  status: string;
  health: string;
  progress: number;
}

interface Milestone {
  id: string;
  title: string;
  dueDate?: string | null;
  status: string;
}

interface Task {
  id: string;
  title: string;
  priority: string;
  dueDate?: string | null;
  statusCategory: string;
}

interface CalendarItem {
  id: string;
  label: string;
  type: "milestone" | "task";
  priority?: string;
}

function dotColor(type: "milestone" | "task", priority?: string) {
  if (type === "milestone") return "var(--brand-primary)";
  if (priority === "CRITICAL") return "var(--status-danger)";
  if (priority === "HIGH") return "var(--status-warning)";
  return "var(--status-info)";
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function CalendarPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [itemsByDate, setItemsByDate] = useState<Record<string, CalendarItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [today] = useState(() => new Date());
  const [viewDate, setViewDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [projRes, msRes, taskRes] = await Promise.all([
        fetch(`/api/projects/${id}`),
        fetch(`/api/projects/${id}/milestones`),
        fetch(`/api/projects/${id}/tasks`),
      ]);
      if (projRes.ok) setProject(await projRes.json());
      const milestones: Milestone[] = msRes.ok ? (await msRes.json()).milestones ?? [] : [];
      const tasks: Task[] = taskRes.ok ? await taskRes.json() : [];

      const map: Record<string, CalendarItem[]> = {};
      for (const m of milestones) {
        if (!m.dueDate) continue;
        const key = m.dueDate.slice(0, 10);
        (map[key] ??= []).push({ id: m.id, label: m.title, type: "milestone" });
      }
      for (const t of tasks) {
        if (!t.dueDate || t.statusCategory === "COMPLETED" || t.statusCategory === "CANCELLED") continue;
        const key = t.dueDate.slice(0, 10);
        (map[key] ??= []).push({ id: t.id, label: t.title, type: "task", priority: t.priority });
      }
      setItemsByDate(map);
      setLoading(false);
    }
    load();
  }, [id]);

  function prevMonth() { setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1)); setSelectedDate(null); }
  function nextMonth() { setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1)); setSelectedDate(null); }

  // Build calendar grid: pad to Mon start
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  // Monday=0 … Sunday=6
  const startPad = (firstDay.getDay() + 6) % 7;
  const cells: (Date | null)[] = [
    ...Array(startPad).fill(null),
    ...Array.from({ length: lastDay.getDate() }, (_, i) => new Date(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayKey = isoDate(today);
  const selectedItems = selectedDate ? (itemsByDate[selectedDate] ?? []) : [];

  const hasItemsThisMonth = Object.keys(itemsByDate).some((k) => k.startsWith(`${year}-${String(month + 1).padStart(2, "0")}`));

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
        <div className="h-80 rounded-xl bg-[var(--surface-bg)] animate-pulse" />
      </div>
    );
  }

  if (!project) return <p className="text-sm text-[var(--text-muted)]">Project not found.</p>;

  return (
    <div className="space-y-5">
      <ProjectHeader
        id={id}
        name={project.name}
        status={project.status}
        health={project.health}
        progress={project.progress}
        activeTab="calendar"
      />

      <div className="rounded-xl border p-5 space-y-4" style={{ background: "var(--surface-card)", borderColor: "var(--border)" }}>
        {/* Month header */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
            {MONTH_NAMES[month]} {year}
          </h2>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={prevMonth} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { setViewDate(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDate(null); }}>
              Today
            </Button>
            <Button variant="ghost" size="sm" onClick={nextMonth} aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Weekday headers + grid — scroll on small screens */}
        <div className="overflow-x-auto">
        <div style={{ minWidth: 480 }}>
        <div className="grid grid-cols-7 gap-px">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1 text-center text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-px rounded-lg overflow-hidden" style={{ background: "var(--border)" }}>
          {cells.map((date, idx) => {
            if (!date) {
              return <div key={`pad-${idx}`} style={{ background: "var(--surface-bg)", minHeight: 72 }} />;
            }
            const key = isoDate(date);
            const items = itemsByDate[key] ?? [];
            const isToday = key === todayKey;
            const isSelected = key === selectedDate;

            return (
              <button
                key={key}
                onClick={() => setSelectedDate(isSelected ? null : key)}
                className="text-left p-2 transition-colors"
                style={{
                  background: isSelected
                    ? "var(--nav-active-bg)"
                    : isToday
                    ? "color-mix(in srgb, var(--brand-accent) 10%, var(--surface-card))"
                    : "var(--surface-card)",
                  minHeight: 72,
                  cursor: "pointer",
                  border: "none",
                }}
              >
                <span
                  className="text-xs font-medium inline-flex items-center justify-center rounded-full"
                  style={{
                    width: 22,
                    height: 22,
                    background: isToday ? "var(--brand-primary)" : "transparent",
                    color: isToday ? "white" : "var(--text-secondary)",
                  }}
                >
                  {date.getDate()}
                </span>
                {items.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-0.5">
                    {items.slice(0, 4).map((item) =>
                      item.type === "milestone" ? (
                        <span key={item.id} className="text-[9px] leading-none" style={{ color: dotColor("milestone") }}>◇</span>
                      ) : (
                        <span
                          key={item.id}
                          className="rounded-full"
                          style={{ width: 6, height: 6, background: dotColor("task", item.priority), display: "inline-block" }}
                        />
                      )
                    )}
                    {items.length > 4 && (
                      <span className="text-[9px]" style={{ color: "var(--text-muted)" }}>+{items.length - 4}</span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        </div>{/* end minWidth wrapper */}
        </div>{/* end overflow-x-auto */}

        {/* Empty state */}
        {!hasItemsThisMonth && (
          <p className="text-center text-sm py-2" style={{ color: "var(--text-muted)" }}>No items due this month.</p>
        )}
      </div>

      {/* Selected day detail */}
      {selectedDate && selectedItems.length > 0 && (
        <div className="rounded-xl border p-4 space-y-2" style={{ background: "var(--surface-card)", borderColor: "var(--border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {new Date(selectedDate + "T00:00:00").toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}
          </h3>
          <ul className="space-y-1">
            {selectedItems.map((item) => (
              <li key={item.id} className="flex items-center gap-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                {item.type === "milestone" ? (
                  <span style={{ color: dotColor("milestone") }}>◇</span>
                ) : (
                  <span className="rounded-full inline-block" style={{ width: 8, height: 8, background: dotColor("task", item.priority), flexShrink: 0 }} />
                )}
                <span>{item.label}</span>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {item.type === "milestone" ? "Milestone" : item.priority?.charAt(0) + item.priority!.slice(1).toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs" style={{ color: "var(--text-muted)" }}>
        <span className="flex items-center gap-1"><span style={{ color: "var(--brand-primary)" }}>◇</span> Milestone</span>
        <span className="flex items-center gap-1"><span className="rounded-full inline-block" style={{ width: 8, height: 8, background: "var(--status-danger)" }} /> Critical task</span>
        <span className="flex items-center gap-1"><span className="rounded-full inline-block" style={{ width: 8, height: 8, background: "var(--status-warning)" }} /> High task</span>
        <span className="flex items-center gap-1"><span className="rounded-full inline-block" style={{ width: 8, height: 8, background: "var(--status-info)" }} /> Other task</span>
      </div>
    </div>
  );
}
