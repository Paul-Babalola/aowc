import React from "react";
import Link from "next/link";
import { Plus, Target } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

function statusVariant(s: string): "success" | "muted" | "danger" | "warning" | "info" {
  if (s === "ACTIVE") return "success";
  if (s === "ACHIEVED") return "muted";
  if (s === "CANCELLED") return "danger";
  return "info";
}

function statusLabel(s: string) {
  if (s === "ACHIEVED") return "Achieved";
  if (s === "CANCELLED") return "Cancelled";
  return "Active";
}

export default async function ObjectivesPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const objectives = await prisma.objective.findMany({
    where: { organizationId: member.organizationId },
    include: {
      initiatives: { select: { id: true } },
      projects: { select: { projectId: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Objectives</h1>
          <p className="page-subtitle">
            {objectives.length} organizational objective{objectives.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/objectives/new">
            <Plus className="h-4 w-4 mr-1" />
            New Objective
          </Link>
        </Button>
      </div>

      {objectives.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Target className="h-10 w-10 text-[var(--text-muted)] mb-3" />
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No objectives yet</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">
            Create your first organizational objective to track strategic goals
          </p>
          <Button asChild size="sm">
            <Link href="/objectives/new">New Objective</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {objectives.map((obj) => (
            <Link key={obj.id} href={`/objectives/${obj.id}`} className="block">
              <Card className="hover:shadow-sm transition-shadow cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Target className="h-4 w-4 text-[var(--brand-primary)] mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="text-sm font-medium text-[var(--text-primary)]">{obj.title}</h3>
                        <Badge variant={statusVariant(obj.status)}>{statusLabel(obj.status)}</Badge>
                      </div>
                      {obj.description && (
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2 mb-2">{obj.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
                        <span>
                          {obj.initiatives.length} initiative{obj.initiatives.length !== 1 ? "s" : ""}
                        </span>
                        <span>
                          {obj.projects.length} project{obj.projects.length !== 1 ? "s" : ""}
                        </span>
                        {obj.targetDate && (
                          <span>
                            Target:{" "}
                            {new Date(obj.targetDate).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
