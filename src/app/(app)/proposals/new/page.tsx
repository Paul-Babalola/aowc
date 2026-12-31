"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export default function NewProposalPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("BOTTOM_UP");
  const [category, setCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  async function draftWithAi() {
    if (!title.trim()) return;
    setAiDrafting(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/draft-proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), context: description }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(res.status === 503 ? "AI is not configured. Set ANTHROPIC_API_KEY to enable this feature." : (data.error ?? "AI generation failed"));
        return;
      }
      const parts: string[] = [];
      if (data.description) parts.push(data.description);
      if (data.rationale) parts.push(`\nRationale: ${data.rationale}`);
      if (data.expectedImpact) parts.push(`\nExpected Impact: ${data.expectedImpact}`);
      if (parts.length > 0) setDescription(parts.join(""));
    } finally {
      setAiDrafting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const errors: Record<string, string> = {};
    if (!title.trim()) errors.title = "Title is required";
    if (!description.trim()) errors.description = "Description is required";
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, type, category: category || undefined }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to create proposal");
      }
      const data = await res.json();
      router.push(`/proposals/${data.proposal.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
        <Link href="/proposals" className="hover:text-[var(--text-primary)]">Proposals</Link>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--text-primary)]" aria-current="page">New</span>
      </nav>
      <h1 className="text-lg font-semibold text-[var(--text-primary)]">New Proposal</h1>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="proposal-title" className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
                Title
              </label>
              <Input
                id="proposal-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Proposal title…"
                aria-describedby={fieldErrors.title ? "title-error" : undefined}
              />
              {fieldErrors.title && (
                <p id="title-error" className="text-xs text-red-600">{fieldErrors.title}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="proposal-description" className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
                  Description
                </label>
                {title.trim() && (
                  <Button type="button" variant="outline" size="sm" disabled={aiDrafting} onClick={draftWithAi}
                    className="h-7 text-xs px-2.5">
                    <Sparkles className="h-3 w-3 mr-1" />
                    {aiDrafting ? "Drafting…" : "AI Draft Body"}
                  </Button>
                )}
              </div>
              <textarea
                id="proposal-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={8}
                placeholder="Describe the proposal, its rationale, and expected impact…"
                className="input resize-none font-mono"
                aria-describedby={fieldErrors.description ? "description-error" : undefined}
              />
              {fieldErrors.description && (
                <p id="description-error" className="text-xs text-red-600">{fieldErrors.description}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="proposal-type" className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
                  Type
                </label>
                <select
                  id="proposal-type"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="input"
                >
                  <option value="BOTTOM_UP">Bottom-Up</option>
                  <option value="TOP_DOWN">Top-Down</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="proposal-category" className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
                  Category (optional)
                </label>
                <Input
                  id="proposal-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. Policy, Budget…"
                />
              </div>
            </div>

            {aiError && <p className="text-xs text-amber-600">{aiError}</p>}
            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="flex gap-3">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Submitting…" : "Submit Proposal"}
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/proposals">Cancel</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
