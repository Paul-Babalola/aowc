"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

interface ProposalReviewFormProps {
  proposalId: string;
}

const ACTIONS = [
  { value: "APPROVE", label: "Approve", cls: "bg-green-600 hover:bg-green-700 text-white" },
  { value: "REJECT", label: "Reject", cls: "bg-red-600 hover:bg-red-700 text-white" },
  { value: "REQUEST_CHANGES", label: "Request Changes", cls: "bg-amber-500 hover:bg-amber-600 text-white" },
  { value: "ACKNOWLEDGE", label: "Acknowledge", cls: "border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-bg)]" },
] as const;

export function ProposalReviewForm({ proposalId }: ProposalReviewFormProps) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: string) {
    setLoading(action);
    setError(null);
    try {
      const res = await fetch(`/api/proposals/${proposalId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, comment: comment.trim() || undefined }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to submit review");
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 space-y-4">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">Submit Your Review</h3>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Add a comment (optional)…"
        rows={3}
        className="w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] resize-none"
      />

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {ACTIONS.map((a) => (
          <button
            key={a.value}
            onClick={() => submit(a.value)}
            disabled={loading !== null}
            className={`inline-flex items-center px-3 h-8 rounded-md text-xs font-medium transition-colors disabled:opacity-50 ${a.cls}`}
          >
            {loading === a.value ? "Submitting…" : a.label}
          </button>
        ))}
      </div>
    </div>
  );
}
