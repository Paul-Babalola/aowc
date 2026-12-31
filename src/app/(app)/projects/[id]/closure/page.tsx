"use client";

import { useState, useTransition } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CHECKLIST = [
  "All tasks are complete or transferred",
  "Open blockers have been resolved or accepted",
  "Final deliverables have been handed off",
  "Budget reconciliation is complete",
  "Documentation is up to date",
];

export default function ProjectClosurePage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<boolean[]>(CHECKLIST.map(() => false));
  const [form, setForm] = useState({ summary: "", lessonsLearned: "", handoverNote: "" });

  const allChecked = checked.every(Boolean);

  function toggle(i: number) {
    setChecked((prev) => prev.map((v, j) => (j === i ? !v : v)));
  }

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleClose(e: React.FormEvent) {
    e.preventDefault();
    if (!allChecked) return;
    startTransition(async () => {
      setError(null);
      try {
        const res = await fetch(`/api/projects/${projectId}/closure`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            summary: form.summary.trim(),
            lessonsLearned: form.lessonsLearned.trim() || null,
            handoverNote: form.handoverNote.trim() || null,
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          setError(data.error?.message ?? data.error ?? "Failed to close project");
          return;
        }
        router.push(`/projects/${projectId}`);
        router.refresh();
      } catch {
        setError("Network error — please try again");
      }
    });
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center gap-2">
        <Link
          href={`/projects/${projectId}`}
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Close Project</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Closure Checklist</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {CHECKLIST.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => toggle(i)}
              className="flex items-start gap-3 w-full text-left group"
            >
              {checked[i] ? (
                <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0 text-[var(--status-success)]" />
              ) : (
                <Circle className="h-5 w-5 mt-0.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
              )}
              <span
                className={`text-sm transition-colors ${
                  checked[i] ? "line-through text-[var(--text-muted)]" : "text-[var(--text-primary)]"
                }`}
              >
                {item}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>

      <form onSubmit={handleClose}>
        <Card>
          <CardHeader>
            <CardTitle>Closure Report</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">
                Summary <span className="text-[var(--status-danger)]">*</span>
              </label>
              <textarea
                value={form.summary}
                onChange={(e) => set("summary", e.target.value)}
                placeholder="What was achieved? What were the outcomes?"
                rows={4}
                required
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/30"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Lessons Learned</label>
              <textarea
                value={form.lessonsLearned}
                onChange={(e) => set("lessonsLearned", e.target.value)}
                placeholder="What worked well? What would you do differently?"
                rows={3}
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/30"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Handover Note</label>
              <textarea
                value={form.handoverNote}
                onChange={(e) => set("handoverNote", e.target.value)}
                placeholder="Who is responsible for follow-up items? Where are the deliverables?"
                rows={3}
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/30"
              />
            </div>

            {!allChecked && (
              <p className="text-xs text-[var(--text-muted)]">
                Complete all checklist items before closing.
              </p>
            )}

            {error && <p className="text-xs text-[var(--status-danger)]">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => router.back()}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending || !allChecked || !form.summary.trim()}
              >
                {isPending ? "Closing…" : "Close Project"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
