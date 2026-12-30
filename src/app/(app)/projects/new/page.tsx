"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NewProjectPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    description: "",
    status: "PLANNING",
    startDate: "",
    targetDate: "",
    estimatedBudget: "",
    currency: "USD",
  });

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setError(null);
      try {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
            description: form.description || null,
            status: form.status,
            startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
            targetDate: form.targetDate ? new Date(form.targetDate).toISOString() : null,
            estimatedBudget: form.estimatedBudget ? parseFloat(form.estimatedBudget) : null,
            currency: form.currency,
          }),
        });
        if (!res.ok) {
          const data = await res.json();
          setError(data.error?.message ?? "Failed to create project");
          return;
        }
        const project = await res.json();
        router.push(`/projects/${project.id}/list`);
      } catch {
        setError("Network error — please try again");
      }
    });
  }

  return (
    <div className="max-w-xl space-y-5">
      <div className="flex items-center gap-2">
        <Link href="/projects" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">New Project</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Name *</label>
              <Input
                autoFocus
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Q1 Product Launch"
                required
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="What is this project about?"
                rows={3}
                className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => set("status", e.target.value)}
                className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
              >
                {["PLANNING", "ACTIVE", "ON_HOLD"].map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Start date</label>
                <Input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Target date</label>
                <Input type="date" value={form.targetDate} onChange={(e) => set("targetDate", e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Estimated budget</label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.estimatedBudget}
                  onChange={(e) => set("estimatedBudget", e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Currency</label>
                <select
                  value={form.currency}
                  onChange={(e) => set("currency", e.target.value)}
                  className="w-full h-9 rounded-md border border-[var(--border)] bg-white px-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                >
                  {["USD", "EUR", "GBP", "NGN", "CAD", "AUD"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {error && <p className="text-xs text-[var(--status-danger)]">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => router.push("/projects")}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || !form.name.trim()}>
                {isPending ? "Creating…" : "Create Project"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
