"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function StartRunPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [title, setTitle] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStarting(true);
    setError(null);
    try {
      const res = await fetch(`/api/workflows/${params.id}/instances`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() || undefined, triggerType: "MANUAL" }),
      });
      if (!res.ok) throw new Error("Failed to start run");
      const data = await res.json();
      router.push(`/workflows/instances/${data.instance.id}`);
    } catch {
      setError("Failed to start run. Make sure the workflow is published.");
      setStarting(false);
    }
  }

  return (
    <div className="p-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-6">Start Run</h1>
      <form onSubmit={handleSubmit} className="space-y-4 bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-6">
        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Run title (optional)</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Q1 Onboarding — Jane Smith"
          />
          <p className="text-xs text-[var(--text-muted)] mt-1">Leave blank to use the workflow name.</p>
        </div>
        {error && <p className="text-sm text-[var(--status-danger)]">{error}</p>}
        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={starting}
            style={{ backgroundColor: "var(--brand-primary)", color: "#fff" }}
          >
            {starting ? "Starting…" : "Start Run"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
