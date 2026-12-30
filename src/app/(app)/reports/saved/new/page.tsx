"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

const REPORT_TYPES = [
  { value: "PROJECT_HEALTH", label: "Project Health" },
  { value: "TASK_SUMMARY", label: "Task Summary" },
  { value: "WORKFLOW_SUMMARY", label: "Workflow Summary" },
  { value: "AUDIT_EXPORT", label: "Audit Export" },
];

const SCHEDULES = [
  { value: "NONE", label: "No schedule" },
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY", label: "Monthly" },
];

export default function NewReportConfigPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState("PROJECT_HEALTH");
  const [schedule, setSchedule] = useState("NONE");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("Name is required"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/reports/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type, schedule }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      router.push("/reports/saved");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setLoading(false);
    }
  }

  return (
    <div className="max-w-lg space-y-5">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/reports/saved"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>New Report Config</h1>
      </div>

      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Weekly Project Health" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Report Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-9 rounded-md border px-3 text-sm"
                style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--surface-card)" }}
              >
                {REPORT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Schedule</label>
              <select
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="w-full h-9 rounded-md border px-3 text-sm"
                style={{ borderColor: "var(--border)", color: "var(--text-primary)", backgroundColor: "var(--surface-card)" }}
              >
                {SCHEDULES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Saving…" : "Save Report Config"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
