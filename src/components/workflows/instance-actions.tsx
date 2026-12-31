"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

interface InstanceActionsProps {
  instanceId: string;
  status: string;
  currentStepType?: string;
}

export function InstanceActions({ instanceId, status, currentStepType }: InstanceActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [branch, setBranch] = useState<"true" | "false">("true");

  async function doAction(action: "pause" | "resume" | "cancel") {
    setLoading(true);
    try {
      await fetch(`/api/workflows/instances/${instanceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function completeStep() {
    setLoading(true);
    try {
      const note = currentStepType === "CONDITION" ? branch : undefined;
      await fetch(`/api/workflows/instances/${instanceId}/complete-step`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (status === "COMPLETED" || status === "CANCELLED" || status === "FAILED") {
    return <span className="text-sm text-[var(--text-muted)]">Finished</span>;
  }

  return (
    <div className="flex gap-2 flex-wrap items-center">
      {status === "RUNNING" && (
        <Button size="sm" variant="outline" onClick={() => doAction("pause")} disabled={loading}>
          Pause
        </Button>
      )}
      {status === "PAUSED" && (
        <Button size="sm" variant="outline" onClick={() => doAction("resume")} disabled={loading}>
          Resume
        </Button>
      )}
      {(status === "RUNNING" || status === "PAUSED" || status === "WAITING_APPROVAL") && (
        <>
          {currentStepType === "CONDITION" && (
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value as "true" | "false")}
              disabled={loading}
              className="border border-[var(--border)] rounded-md px-2 py-1 text-sm bg-white text-[var(--text-primary)]"
            >
              <option value="true">Branch: True</option>
              <option value="false">Branch: False</option>
            </select>
          )}
          <Button size="sm" variant="outline" onClick={completeStep} disabled={loading}>
            Complete Step
          </Button>
          <Button size="sm" variant="destructive" onClick={() => doAction("cancel")} disabled={loading}>
            Cancel
          </Button>
        </>
      )}
    </div>
  );
}
