"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, initials } from "@/lib/utils";

interface MemberCardProps {
  id: string;
  name?: string | null;
  email: string;
  avatarUrl?: string | null;
  roleName?: string;
  departmentName?: string | null;
  positionTitle?: string | null;
  status: string;
}

export function MemberCard({
  id,
  name,
  email,
  avatarUrl,
  roleName,
  departmentName,
  positionTitle,
  status,
}: MemberCardProps) {
  const displayName = name ?? email;

  return (
    <Link href={`/people/${id}`} className="block group">
      <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
        <CardContent className="p-5 flex flex-col gap-3">
          <div className="flex items-start gap-3">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-10 w-10 rounded-full object-cover shrink-0"
              />
            ) : (
              <div
                className="h-10 w-10 rounded-full flex items-center justify-center shrink-0 text-sm font-semibold text-white"
                style={{ backgroundColor: "var(--brand-primary)" }}
              >
                {initials(displayName)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)] transition-colors">
                {displayName}
              </p>
              <p className="text-xs text-[var(--text-muted)]">{email}</p>
            </div>
            <Badge
              variant={status === "ACTIVE" ? "success" : "muted"}
              className="shrink-0 capitalize"
            >
              {status.toLowerCase()}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
            {positionTitle && <span className="truncate">{positionTitle}</span>}
            {departmentName && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs",
                  "bg-[var(--surface-bg)] text-[var(--text-muted)]",
                )}
              >
                {departmentName}
              </span>
            )}
            {roleName && (
              <Badge variant="outline">{roleName}</Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
