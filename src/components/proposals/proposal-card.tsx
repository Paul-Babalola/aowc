"use client";

import Link from "next/link";
import { FileText, User, MessageSquare } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ProposalCardProps {
  id: string;
  title: string;
  type: string;
  status: string;
  submittedBy: { name: string | null; email: string };
  reviewCount: number;
  createdAt: Date | string;
}

function statusVariant(s: string): "default" | "success" | "warning" | "danger" | "muted" | "outline" {
  if (s === "APPROVED") return "success";
  if (s === "REJECTED") return "danger";
  if (s === "IN_REVIEW") return "warning";
  if (s === "SUBMITTED") return "info" as never;
  return "muted";
}

function statusLabel(s: string) {
  return s.replace("_", " ").charAt(0) + s.replace("_", " ").slice(1).toLowerCase();
}

function typeLabel(t: string) {
  return t === "BOTTOM_UP" ? "Bottom-Up" : "Top-Down";
}

export function ProposalCard({ id, title, type, status, submittedBy, reviewCount, createdAt }: ProposalCardProps) {
  const date = new Date(createdAt);
  return (
    <Link href={`/proposals/${id}`} className="block group">
      <Card className="hover:shadow-md transition-shadow cursor-pointer">
        <CardContent className="p-5 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 text-[var(--brand-primary)] shrink-0" />
              <h3 className="font-semibold text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--brand-primary)] transition-colors">
                {title}
              </h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Badge variant="outline">{typeLabel(type)}</Badge>
              <Badge variant={statusVariant(status)}>{statusLabel(status)}</Badge>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {submittedBy.name ?? submittedBy.email}
            </span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                {reviewCount} review{reviewCount !== 1 ? "s" : ""}
              </span>
              <span>{date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
