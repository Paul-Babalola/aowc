"use client";
import { useState, useEffect, useRef } from "react";
import { Timer, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  projectId: string;
  taskId: string;
}

export function TimerButton({ projectId, taskId }: Props) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/tasks/${taskId}/timer`)
      .then((r) => r.json())
      .then((timer: { id?: string; startedAt?: string; stoppedAt?: string | null } | null) => {
        if (timer?.id && !timer.stoppedAt) {
          const start = new Date(timer.startedAt!);
          setRunning(true);
          setElapsed(Math.floor((Date.now() - start.getTime()) / 1000));
        }
      })
      .catch(() => {});
  }, [projectId, taskId]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  function fmt(secs: number) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  async function toggle() {
    if (running) {
      await fetch(`/api/projects/${projectId}/tasks/${taskId}/timer`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      setRunning(false);
      setElapsed(0);
    } else {
      await fetch(`/api/projects/${projectId}/tasks/${taskId}/timer`, { method: "POST" });
      setRunning(true);
      setElapsed(0);
    }
  }

  return (
    <Button
      size="sm"
      variant={running ? "default" : "outline"}
      onClick={toggle}
      className="gap-1.5 font-mono text-xs"
    >
      {running ? <Square className="h-3 w-3" /> : <Timer className="h-3 w-3" />}
      {running ? fmt(elapsed) : "Start timer"}
    </Button>
  );
}
