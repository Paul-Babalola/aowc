"use client";
import { useState, useEffect } from "react";

const EVENT_LABELS: Record<string, string> = {
  "task.assigned": "Task assigned to me",
  "task.comment": "Comment on my task",
  "proposal.review": "Proposal review request",
  "workflow.step": "Workflow step completed",
  "blocker": "Blocker assigned to me",
  "mention": "Mention",
};

interface Pref {
  eventType: string;
  inApp: boolean;
  email: boolean;
  slack: boolean;
}

export function NotificationPrefsForm() {
  const [prefs, setPrefs] = useState<Pref[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me/notification-prefs")
      .then((r) => r.json())
      .then((data) => setPrefs(Array.isArray(data) ? data : []));
  }, []);

  async function update(eventType: string, field: "inApp" | "email" | "slack", value: boolean) {
    setSaving(eventType);
    setPrefs((prev) => prev.map((p) => (p.eventType === eventType ? { ...p, [field]: value } : p)));
    await fetch("/api/me/notification-prefs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType, [field]: value }),
    });
    setSaving(null);
  }

  if (prefs.length === 0) {
    return <div className="text-sm text-[var(--text-muted)]">Loading preferences…</div>;
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] overflow-hidden">
      <div className="grid grid-cols-[1fr_80px_80px_80px] gap-0 px-5 py-3 border-b border-[var(--border)] bg-[var(--surface-bg)]">
        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">Event</span>
        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide text-center">In-app</span>
        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide text-center">Email</span>
        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide text-center">Slack</span>
      </div>
      {prefs.map((pref) => (
        <div
          key={pref.eventType}
          className="grid grid-cols-[1fr_80px_80px_80px] gap-0 px-5 py-3.5 border-b border-[var(--border)] last:border-0 items-center"
        >
          <span className="text-sm text-[var(--text-primary)]">
            {EVENT_LABELS[pref.eventType] ?? pref.eventType}
          </span>
          {(["inApp", "email", "slack"] as const).map((field) => (
            <div key={field} className="flex justify-center">
              <input
                type="checkbox"
                checked={pref[field]}
                disabled={saving === pref.eventType}
                onChange={(e) => update(pref.eventType, field, e.target.checked)}
                className="h-4 w-4 rounded cursor-pointer accent-[#440066]"
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
