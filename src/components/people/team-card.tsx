"use client";

import Link from "next/link";
import { Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TeamCardProps {
  id: string;
  name: string;
  departmentName?: string | null;
  memberCount?: number;
}

export function TeamCard({ id, name, departmentName, memberCount }: TeamCardProps) {
  return (
    <Link href={`/teams/${id}`} className="block group">
      <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
        <CardContent className="p-5 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--brand-primary)] transition-colors">
              {name}
            </h3>
            {memberCount != null && (
              <span className="flex items-center gap-1 text-xs text-[var(--text-muted)] shrink-0">
                <Users className="h-3.5 w-3.5" />
                {memberCount}
              </span>
            )}
          </div>
          {departmentName && (
            <Badge variant="outline" className="w-fit">{departmentName}</Badge>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
