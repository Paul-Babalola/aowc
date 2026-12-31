"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function WithdrawButton({ proposalId }: { proposalId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleWithdraw() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/proposals/${proposalId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "WITHDRAWN" }),
      });
      if (!res.ok) throw new Error("Request failed");
      router.push("/proposals");
      router.refresh();
    } catch {
      setError("Failed to withdraw. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (confirming) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-secondary)]">Withdraw this proposal?</span>
          <button
            type="button"
            onClick={handleWithdraw}
            disabled={loading}
            className="inline-flex items-center px-3 h-7 rounded-md bg-red-600 text-xs font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {loading ? "Withdrawing…" : "Yes, withdraw"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={loading}
            className="inline-flex items-center px-3 h-7 rounded-md border border-[var(--border)] text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-bg)] transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="inline-flex items-center px-3 h-8 rounded-md border border-[var(--border)] text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-bg)] transition-colors"
    >
      Withdraw Proposal
    </button>
  );
}
