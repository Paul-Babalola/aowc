"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";

interface Department {
  id: string;
  name: string;
}

export default function NewTeamPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Fetch departments for the select
    fetch("/api/people?limit=1") // piggyback to get org context — departments come from org
      .catch(() => null);

    fetch("/api/teams")
      .then((r) => r.json())
      .then((teams) => {
        // Extract unique departments from teams (fallback: use /api/people filter approach)
        const seen = new Map<string, Department>();
        for (const t of teams) {
          if (t.department) seen.set(t.department.id, t.department);
        }
        setDepartments(Array.from(seen.values()));
      })
      .catch(() => null);
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const data = new FormData(e.currentTarget);
    const body = {
      name: data.get("name"),
      departmentId: data.get("departmentId"),
    };

    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(typeof j.error === "string" ? j.error : "Failed to create team");
        return;
      }

      const team = await res.json();
      router.push(`/teams/${team.id}`);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5 max-w-lg">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/teams">
            <ChevronLeft className="h-4 w-4" />
            Teams
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">New Team</h1>
        <p className="text-sm text-[var(--text-muted)]">Create a team within a department</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
            Team name <span className="text-red-500">*</span>
          </label>
          <input
            name="name"
            required
            placeholder="e.g. Backend Platform"
            className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm bg-white text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
            Department <span className="text-red-500">*</span>
          </label>
          <select
            name="departmentId"
            required
            className="w-full h-9 rounded-md border border-[var(--border)] px-3 text-sm bg-white text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          >
            <option value="">Select a department…</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          {departments.length === 0 && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              No departments found. Create one first under Settings.
            </p>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex gap-3">
          <Button type="submit" disabled={loading || departments.length === 0}>
            {loading ? "Creating…" : "Create team"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
