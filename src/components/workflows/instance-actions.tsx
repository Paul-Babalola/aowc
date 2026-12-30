"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

interface InstanceActionsProps {
  instanceId: string;
  status: string;
}

export function InstanceActions({ instanceId, status }: InstanceActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function doAction(action: "pause" | "resume" | "cancel" | "complete") {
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

  if (status === "COMPLETED" || status === "CANCELLED" || status === "FAILED") {
    return <span className="text-sm text-[var(--text-muted)]">Finished</span>;
  }

  return (
    <div className="flex gap-2 flex-wrap">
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
          <Button size="sm" variant="outline" onClick={() => doAction("complete")} disabled={loading}>
            Mark Complete
          </Button>
          <Button size="sm" variant="destructive" onClick={() => doAction("cancel")} disabled={loading}>
            Cancel
          </Button>
        </>
      )}
    </div>
  );
}
