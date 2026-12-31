"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { UserCheck } from "lucide-react";

interface Member {
  id: string;
  name: string | null;
  email: string;
}

interface Props {
  proposalId: string;
  members: Member[];
}

export function DelegateButton({ proposalId, members }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [toMemberId, setToMemberId] = useState("");
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!toMemberId) { setError("Please select a delegate"); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/proposals/${proposalId}/delegate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toMemberId,
          reason: reason || undefined,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Failed to delegate");
        return;
      }
      setOpen(false);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <UserCheck className="h-4 w-4 mr-1.5" />
        Delegate Review
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-5 space-y-4">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">Delegate Review</h3>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Delegate to</label>
          <select
            value={toMemberId}
            onChange={(e) => setToMemberId(e.target.value)}
            className="w-full text-sm border border-[var(--border)] rounded-lg px-3 py-2 bg-white"
            required
          >
            <option value="">Select a member…</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name ?? m.email}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Reason (optional)</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="e.g. On leave this week"
            className="w-full text-sm border border-[var(--border)] rounded-lg px-3 py-2 bg-white resize-none"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--text-muted)] block mb-1">Expires (optional)</label>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="text-sm border border-[var(--border)] rounded-lg px-3 py-2 bg-white"
          />
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={loading}>
            {loading ? "Delegating…" : "Delegate"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
