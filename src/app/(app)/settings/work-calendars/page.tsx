"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, ChevronDown, ChevronRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { WorkCalendarForm } from "@/components/settings/work-calendar-form";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface Holiday {
  id: string;
  name: string;
  date: string;
}

interface WorkCalendar {
  id: string;
  name: string;
  timezone: string;
  workdayStart: string;
  workdayEnd: string;
  workDays: number[];
  isDefault: boolean;
  _count?: { holidays: number };
  holidays?: Holiday[];
}

export default function WorkCalendarsPage() {
  const [calendars, setCalendars] = useState<WorkCalendar[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [holidayData, setHolidayData] = useState<Record<string, Holiday[]>>({});
  const [newHoliday, setNewHoliday] = useState<Record<string, { name: string; date: string }>>({});

  const load = useCallback(async () => {
    const r = await fetch("/api/settings/work-calendars");
    if (r.ok) setCalendars(await r.json());
  }, []);

  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  async function create(data: Omit<WorkCalendar, "id" | "_count" | "holidays">) {
    const r = await fetch("/api/settings/work-calendars", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!r.ok) throw new Error("Failed to create");
    setShowCreate(false);
    load();
  }

  async function del(id: string) {
    if (!confirm("Delete this calendar?")) return;
    await fetch(`/api/settings/work-calendars/${id}`, { method: "DELETE" });
    load();
  }

  async function setDefault(id: string) {
    await fetch(`/api/settings/work-calendars/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    load();
  }

  async function expandCalendar(id: string) {
    if (expanded === id) {
      setExpanded(null);
      return;
    }
    setExpanded(id);
    if (!holidayData[id]) {
      const r = await fetch(`/api/settings/work-calendars/${id}/holidays`);
      if (r.ok) { const d = await r.json(); setHolidayData((prev) => ({ ...prev, [id]: d })); }
    }
  }

  async function addHoliday(calId: string) {
    const h = newHoliday[calId];
    if (!h?.name || !h?.date) return;
    await fetch(`/api/settings/work-calendars/${calId}/holidays`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: h.name, date: new Date(h.date).toISOString() }),
    });
    setNewHoliday((prev) => ({ ...prev, [calId]: { name: "", date: "" } }));
    const r = await fetch(`/api/settings/work-calendars/${calId}/holidays`);
    if (r.ok) { const d2 = await r.json(); setHolidayData((prev) => ({ ...prev, [calId]: d2 })); }
  }

  async function removeHoliday(calId: string, holidayId: string) {
    await fetch(`/api/settings/work-calendars/${calId}/holidays`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ holidayId }),
    });
    setHolidayData((prev) => ({
      ...prev,
      [calId]: (prev[calId] ?? []).filter((h) => h.id !== holidayId),
    }));
  }

  return (
    <div className="space-y-5">
      <div className="page-header">
          <div>
            <h1 className="page-title">Work Calendars</h1>
            <p className="page-subtitle">Define working hours and holidays for SLA calculations</p>
          </div>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> New Calendar
          </Button>
        </div>

        {showCreate && (
          <div className="card p-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">New Work Calendar</h2>
            <WorkCalendarForm onSave={create} onCancel={() => setShowCreate(false)} />
          </div>
        )}

        {calendars.length === 0 && !showCreate && (
          <div className="card p-10 text-center text-sm text-[var(--text-muted)]">
            No work calendars configured. Create one to enable SLA business-time calculations.
          </div>
        )}

        <div className="space-y-3">
          {calendars.map((cal) => (
            <div key={cal.id} className="card">
              <div className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <button onClick={() => expandCalendar(cal.id)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    {expanded === cal.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">{cal.name}</span>
                      {cal.isDefault && <Badge variant="info">Default</Badge>}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {cal.timezone} · {cal.workdayStart}–{cal.workdayEnd} ·{" "}
                      {cal.workDays.map((d) => DAYS[d]).join(", ")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!cal.isDefault && (
                    <Button size="sm" variant="outline" onClick={() => setDefault(cal.id)}>
                      <Star className="h-3.5 w-3.5 mr-1" /> Set default
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => del(cal.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {expanded === cal.id && (
                <div className="border-t border-[var(--border)] px-4 pb-4 pt-3">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-3">Public Holidays</h3>
                  {(holidayData[cal.id] ?? []).length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] mb-3">No holidays added.</p>
                  ) : (
                    <ul className="space-y-1 mb-3">
                      {(holidayData[cal.id] ?? []).map((h) => (
                        <li key={h.id} className="flex items-center justify-between text-sm">
                          <span className="text-[var(--text-primary)]">{h.name}</span>
                          <div className="flex items-center gap-3">
                            <span className="text-[var(--text-muted)]">
                              {new Date(h.date).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}
                            </span>
                            <button onClick={() => removeHoliday(cal.id, h.id)} className="text-[var(--text-muted)] hover:text-[var(--status-danger)]">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex gap-2">
                    <Input
                      placeholder="Holiday name"
                      value={newHoliday[cal.id]?.name ?? ""}
                      onChange={(e) =>
                        setNewHoliday((prev) => ({ ...prev, [cal.id]: { ...prev[cal.id], name: e.target.value } }))
                      }
                      className="h-8 text-sm"
                    />
                    <Input
                      type="date"
                      value={newHoliday[cal.id]?.date ?? ""}
                      onChange={(e) =>
                        setNewHoliday((prev) => ({ ...prev, [cal.id]: { ...prev[cal.id], date: e.target.value } }))
                      }
                      className="h-8 text-sm w-40"
                    />
                    <Button size="sm" onClick={() => addHoliday(cal.id)}>Add</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
    </div>
  );
}
