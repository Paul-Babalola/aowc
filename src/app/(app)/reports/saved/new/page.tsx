"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

const REPORT_TYPES = [
  { value: "PROJECT_HEALTH", label: "Project Health" },
  { value: "TASK_SUMMARY", label: "Task Summary" },
  { value: "WORKFLOW_SUMMARY", label: "Workflow Summary" },
  { value: "PEOPLE_WORKLOAD", label: "People & Workload" },
  { value: "PROPOSAL_STATUS", label: "Proposal Status" },
  { value: "AUDIT_EXPORT", label: "Audit Export" },
];

const FIELDS_BY_TYPE: Record<string, string[]> = {
  PROJECT_HEALTH: ["id", "name", "status", "health", "progress", "startDate", "targetDate", "budget", "activeTaskCount"],
  TASK_SUMMARY: ["id", "title", "status", "priority", "dueDate", "ownerName", "projectName", "estimatedHours"],
  WORKFLOW_SUMMARY: ["id", "name", "status", "stepCount", "startedAt", "completedAt"],
  PEOPLE_WORKLOAD: ["name", "email", "positionTitle", "activeTaskCount", "estimatedHours"],
  PROPOSAL_STATUS: ["id", "title", "status", "type", "submittedAt", "reviewedAt"],
  AUDIT_EXPORT: ["action", "resourceType", "resourceId", "actorName", "createdAt"],
};

const OPERATORS = [
  { value: "equals", label: "equals" },
  { value: "contains", label: "contains" },
  { value: "is_one_of", label: "is one of (comma-separated)" },
  { value: "before", label: "before (date)" },
  { value: "after", label: "after (date)" },
];

const SCHEDULES = [
  { value: "NONE", label: "No schedule" },
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY", label: "Monthly" },
];

interface FilterRow { field: string; operator: string; value: string; }

export default function NewReportConfigPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState("PROJECT_HEALTH");
  const [selectedFields, setSelectedFields] = useState<string[]>(FIELDS_BY_TYPE["PROJECT_HEALTH"]);
  const [filters, setFilters] = useState<FilterRow[]>([]);
  const [groupBy, setGroupBy] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [isShared, setIsShared] = useState(false);
  const [schedule, setSchedule] = useState("NONE");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const availableFields = FIELDS_BY_TYPE[type] ?? [];

  function changeType(t: string) {
    setType(t);
    setSelectedFields(FIELDS_BY_TYPE[t] ?? []);
    setFilters([]);
    setGroupBy("");
    setSortBy("");
  }

  function toggleField(f: string) {
    setSelectedFields((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
    );
  }

  function addFilter() {
    if (filters.length >= 5) return;
    setFilters((prev) => [...prev, { field: availableFields[0] ?? "", operator: "equals", value: "" }]);
  }

  function updateFilter(i: number, patch: Partial<FilterRow>) {
    setFilters((prev) => prev.map((f, idx) => idx === i ? { ...f, ...patch } : f));
  }

  function removeFilter(i: number) {
    setFilters((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("Name is required"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/reports/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type,
          fields: selectedFields,
          filters,
          groupBy: groupBy || null,
          sortBy: sortBy || null,
          sortDir,
          schedule,
          isShared,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      router.push("/reports/saved");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setLoading(false);
    }
  }

  const selectStyle = {
    borderColor: "var(--border)",
    color: "var(--text-primary)",
    backgroundColor: "var(--surface-card)",
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/reports/saved"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>New Report</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Report name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weekly Project Health" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Report type</label>
              <select value={type} onChange={(e) => changeType(e.target.value)} className="w-full h-9 rounded-md border px-3 text-sm" style={selectStyle}>
                {REPORT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Fields */}
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium mb-3" style={{ color: "var(--text-primary)" }}>Fields to include</p>
            <div className="grid grid-cols-2 gap-2">
              {availableFields.map((f) => (
                <label key={f} className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: "var(--text-primary)" }}>
                  <input
                    type="checkbox"
                    checked={selectedFields.includes(f)}
                    onChange={() => toggleField(f)}
                    className="rounded"
                  />
                  {f}
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Filters */}
        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Filters</p>
              {filters.length < 5 && (
                <Button type="button" variant="outline" size="sm" onClick={addFilter}>
                  <Plus className="h-3 w-3 mr-1" /> Add filter
                </Button>
              )}
            </div>
            {filters.length === 0 && (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>No filters — all records will be included.</p>
            )}
            {filters.map((f, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select value={f.field} onChange={(e) => updateFilter(i, { field: e.target.value })} className="h-8 rounded-md border px-2 text-xs flex-1" style={selectStyle}>
                  {availableFields.map((af) => <option key={af} value={af}>{af}</option>)}
                </select>
                <select value={f.operator} onChange={(e) => updateFilter(i, { operator: e.target.value })} className="h-8 rounded-md border px-2 text-xs" style={selectStyle}>
                  {OPERATORS.map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
                </select>
                <Input value={f.value} onChange={(e) => updateFilter(i, { value: e.target.value })} placeholder="value" className="h-8 text-xs flex-1" />
                <button type="button" onClick={() => removeFilter(i)} className="text-red-400 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Grouping & Sort */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Group by</label>
                <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} className="w-full h-9 rounded-md border px-3 text-sm" style={selectStyle}>
                  <option value="">None</option>
                  {availableFields.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Sort by</label>
                <div className="flex gap-2">
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="h-9 rounded-md border px-3 text-sm flex-1" style={selectStyle}>
                    <option value="">None</option>
                    {availableFields.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                  <select value={sortDir} onChange={(e) => setSortDir(e.target.value as "asc" | "desc")} className="h-9 rounded-md border px-2 text-sm w-20" style={selectStyle}>
                    <option value="asc">Asc</option>
                    <option value="desc">Desc</option>
                  </select>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Schedule & Share */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Schedule</label>
              <select value={schedule} onChange={(e) => setSchedule(e.target.value)} className="w-full h-9 rounded-md border px-3 text-sm" style={selectStyle}>
                {SCHEDULES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: "var(--text-primary)" }}>
              <input type="checkbox" checked={isShared} onChange={(e) => setIsShared(e.target.checked)} className="rounded" />
              Share with all org members
            </label>
          </CardContent>
        </Card>

        {error && <p className="text-sm text-red-500">{error}</p>}
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Saving…" : "Save Report"}
        </Button>
      </form>
    </div>
  );
}
