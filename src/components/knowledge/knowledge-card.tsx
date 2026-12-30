"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface KnowledgeCardProps {
  id: string;
  title: string;
  tags: string[];
  classification: string;
  sourceType: string;
  authorName?: string | null;
  updatedAt: Date | string;
}

function classVariant(c: string): "success" | "warning" | "danger" | "outline" {
  if (c === "OFFICIAL") return "success";
  if (c === "OBSERVED") return "outline";
  if (c === "SUGGESTED") return "warning";
  if (c === "OUTDATED" || c === "DISPUTED") return "danger";
  return "outline";
}

function classLabel(c: string) {
  return c.charAt(0) + c.slice(1).toLowerCase();
}

export function KnowledgeCard({ id, title, tags, classification, authorName, updatedAt }: KnowledgeCardProps) {
  const updated = new Date(updatedAt);
  return (
    <Link href={`/knowledge/${id}`} className="block group">
      <Card className="hover:shadow-md transition-shadow h-full">
        <CardContent className="p-5 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold line-clamp-2 group-hover:underline" style={{ color: "var(--text-primary)" }}>
              {title}
            </h3>
            <Badge variant={classVariant(classification)} className="shrink-0 text-xs">
              {classLabel(classification)}
            </Badge>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full text-xs"
                  style={{ backgroundColor: "var(--surface-bg)", color: "var(--text-muted)" }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between text-xs mt-auto" style={{ color: "var(--text-muted)" }}>
            {authorName && <span>{authorName}</span>}
            <span>
              {updated.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
