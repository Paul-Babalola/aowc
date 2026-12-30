"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function NewWorkflowPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), description: description.trim() || undefined }),
      });
      if (!res.ok) throw new Error("Failed to create workflow");
      const data = await res.json();
      router.push(`/workflows/${data.definition.id}/builder`);
    } catch {
      setError("Failed to create workflow. Please try again.");
      setSaving(false);
    }
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-6">New Workflow</h1>
      <form onSubmit={handleSubmit} className="space-y-4 bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-6">
        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">
            Name <span className="text-[var(--status-danger)]">*</span>
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Onboarding Approval"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[var(--text-primary)] mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description"
            rows={3}
            className="w-full border border-[var(--border)] rounded-md px-3 py-2 text-sm text-[var(--text-primary)] bg-white resize-none focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
        </div>
        {error && <p className="text-sm text-[var(--status-danger)]">{error}</p>}
        <div className="flex gap-3 pt-2">
          <Button
            type="submit"
            disabled={saving || !name.trim()}
            style={{ backgroundColor: "var(--brand-primary)", color: "#fff" }}
          >
            {saving ? "Creating…" : "Create & Build Steps"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
