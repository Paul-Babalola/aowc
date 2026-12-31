"use client";

import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ProjectHeaderProps {
  id: string;
  name: string;
  status: string;
  health: string;
  progress: number;
  activeTab?: "list" | "board" | "milestones" | "timeline" | "calendar" | "blockers" | "budget" | "changes" | "docs";
}

function healthVariant(h: string): "success" | "warning" | "danger" {
  if (h === "ON_TRACK") return "success";
  if (h === "AT_RISK") return "warning";
  return "danger";
}

function healthLabel(h: string) {
  if (h === "ON_TRACK") return "On Track";
  if (h === "AT_RISK") return "At Risk";
  return "Off Track";
}

const TABS = [
  { key: "list",       label: "List" },
  { key: "board",      label: "Board" },
  { key: "milestones", label: "Milestones" },
  { key: "timeline",   label: "Timeline" },
  { key: "calendar",   label: "Calendar" },
  { key: "blockers",   label: "Blockers" },
  { key: "budget",     label: "Budget" },
  { key: "changes",    label: "Changes" },
  { key: "docs",       label: "Docs" },
] as const;

export function ProjectHeader({ id, name, status: _status, health, progress, activeTab }: ProjectHeaderProps) {
  const resolvedTab = activeTab ?? "list";
  return (
    <div className="space-y-3">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm text-[var(--text-muted)]">
        <Link href="/projects" className="hover:text-[var(--text-primary)] transition-colors">Projects</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-[var(--text-primary)] font-medium line-clamp-1">{name}</span>
      </nav>

      {/* Title row */}
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-semibold text-[var(--text-primary)] flex-1 min-w-0 line-clamp-1">{name}</h1>
        <Badge variant={healthVariant(health)}>{healthLabel(health)}</Badge>
        <span className="text-sm text-[var(--text-muted)]">{progress}%</span>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/projects/${id}/settings`}>
            <ExternalLink className="h-4 w-4 mr-1" />
            Settings
          </Link>
        </Button>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-full bg-[var(--surface-bg)] overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${progress}%`,
            backgroundColor:
              health === "ON_TRACK" ? "var(--status-success)" :
              health === "AT_RISK"  ? "var(--status-warning)" : "var(--status-danger)",
          }}
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--border)]">
        {TABS.map(({ key, label }) => (
          <Link
            key={key}
            href={`/projects/${id}/${key}`}
            className={[
              "px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px",
              resolvedTab === key
                ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            ].join(" ")}
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
