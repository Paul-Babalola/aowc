"use client";

import Link from "next/link";
import { Calendar, Users, CheckSquare } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ProjectCardProps {
  id: string;
  name: string;
  description?: string | null;
  status: string;
  health: string;
  progress: number;
  targetDate?: Date | string | null;
  _count?: { tasks: number; members: number };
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

function statusLabel(s: string) {
  return s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ");
}

export function ProjectCard({ id, name, description, status, health, progress, targetDate, _count }: ProjectCardProps) {
  const due = targetDate ? new Date(targetDate) : null;

  return (
    <Link href={`/projects/${id}`} className="block group">
      <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
        <CardContent className="p-5 flex flex-col gap-3 h-full">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--brand-primary)] transition-colors">
              {name}
            </h3>
            <Badge variant={healthVariant(health)} className="shrink-0">
              {healthLabel(health)}
            </Badge>
          </div>

          {description && (
            <p className="text-sm text-[var(--text-muted)] line-clamp-2 flex-1">{description}</p>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-[var(--text-muted)]">Progress</span>
              <span className="text-xs font-medium text-[var(--text-primary)]">{progress}%</span>
            </div>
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
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-3">
              {_count?.tasks != null && (
                <span className="flex items-center gap-1">
                  <CheckSquare className="h-3.5 w-3.5" />
                  {_count.tasks}
                </span>
              )}
              {_count?.members != null && (
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {_count.members}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="text-xs">{statusLabel(status)}</Badge>
              {due && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
