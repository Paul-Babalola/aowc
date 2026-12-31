"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface WorkflowCardProps {
  id: string;
  name: string;
  description?: string | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED" | "PUBLISHED";
  version: number;
  instanceCount: number;
  publishedAt?: string | null;
  updatedAt: string;
}

const statusVariant: Record<string, "default" | "muted" | "outline"> = {
  DRAFT: "muted",
  ACTIVE: "default",
  PUBLISHED: "default",
  ARCHIVED: "outline",
};

const statusLabel: Record<string, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export function WorkflowCard({
  id,
  name,
  description,
  status,
  version,
  instanceCount,
  updatedAt,
}: WorkflowCardProps) {
  const updated = new Date(updatedAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/workflows/${id}`} className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] transition-colors leading-tight">
            {name}
          </Link>
          <Badge variant={statusVariant[status]}>{statusLabel[status]}</Badge>
        </div>
        {description && (
          <p className="text-sm text-[var(--text-muted)] line-clamp-2 mt-1">{description}</p>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <div className="flex gap-3">
            <span>v{version}</span>
            <span>{instanceCount} run{instanceCount !== 1 ? "s" : ""}</span>
          </div>
          <span>Updated {updated}</span>
        </div>
        <div className="flex gap-2 mt-3">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/workflows/${id}`}>View</Link>
          </Button>
          {status !== "ARCHIVED" && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/workflows/${id}/builder`}>Edit</Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
