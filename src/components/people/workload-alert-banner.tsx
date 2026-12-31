"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, X } from "lucide-react";

interface Alert {
  memberId: string;
  memberName: string;
  allocatedHours: number;
  capacityHours: number;
  overloadPercent: number;
  isOverloaded: boolean;
  conflicts: { date: string; tasks: string[] }[];
}

export function WorkloadAlertBanner() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    fetch("/api/people/workload/alerts")
      .then((r) => (r.ok ? r.json() : []))
      .then(setAlerts);
  }, []);

  if (dismissed || alerts.length === 0) return null;

  const overloaded = alerts.filter((a) => a.isOverloaded).length;
  const conflicting = alerts.filter((a) => a.conflicts.length > 0).length;

  return (
    <div
      className="rounded-lg border p-3 mb-4"
      style={{ backgroundColor: "var(--status-warning-bg, #fef3c7)", borderColor: "#d97706" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" style={{ color: "#d97706" }} />
          <div className="min-w-0">
            <p className="text-sm font-medium" style={{ color: "#92400e" }}>
              {overloaded > 0 && `${overloaded} member${overloaded !== 1 ? "s" : ""} overloaded`}
              {overloaded > 0 && conflicting > 0 && " · "}
              {conflicting > 0 && `${conflicting} member${conflicting !== 1 ? "s" : ""} with scheduling conflicts`}
            </p>
            <button
              onClick={() => setExpanded((e) => !e)}
              className="text-xs mt-0.5 flex items-center gap-1 hover:underline"
              style={{ color: "#92400e" }}
            >
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              {expanded ? "Hide details" : "View details"}
            </button>
          </div>
        </div>
        <button onClick={() => setDismissed(true)} className="text-[#92400e] hover:opacity-70 shrink-0">
          <X className="h-4 w-4" />
        </button>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2">
          {alerts.map((a) => (
            <div key={a.memberId} className="text-xs" style={{ color: "#78350f" }}>
              <span className="font-medium">{a.memberName}</span>
              {a.isOverloaded && (
                <span className="ml-1">
                  — {a.overloadPercent}% capacity ({a.allocatedHours}h allocated vs {a.capacityHours}h/week)
                </span>
              )}
              {a.conflicts.map((c) => (
                <div key={c.date} className="ml-3 mt-0.5">
                  Conflict on {new Date(c.date).toLocaleDateString("en", { month: "short", day: "numeric" })}:{" "}
                  {c.tasks.join(", ")}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
