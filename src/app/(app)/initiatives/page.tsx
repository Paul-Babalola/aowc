import React from "react";
import Link from "next/link";
import { Plus, Layers } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

function statusVariant(s: string): "success" | "info" | "danger" | "muted" {
  if (s === "ACTIVE") return "success";
  if (s === "COMPLETED") return "muted";
  if (s === "CANCELLED") return "danger";
  return "info";
}

export default async function InitiativesPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const initiatives = await prisma.initiative.findMany({
    where: { organizationId: member.organizationId },
    include: {
      objective: { select: { id: true, title: true } },
      projects: { select: { projectId: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Initiatives</h1>
          <p className="page-subtitle">{initiatives.length} initiative{initiatives.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/initiatives/new">
            <Plus className="h-4 w-4 mr-1" />
            New Initiative
          </Link>
        </Button>
      </div>

      {initiatives.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Layers className="h-10 w-10 text-[var(--text-muted)] mb-3" />
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No initiatives yet</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Group related projects under an initiative to track progress toward an objective</p>
          <Button asChild size="sm"><Link href="/initiatives/new">New Initiative</Link></Button>
        </div>
      ) : (
        <div className="space-y-3">
          {initiatives.map((ini) => (
            <Link key={ini.id} href={`/initiatives/${ini.id}`} className="block">
              <Card className="hover:shadow-sm transition-shadow cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Layers className="h-4 w-4 text-[var(--brand-primary)] mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-sm font-medium text-[var(--text-primary)]">{ini.title}</h3>
                        <Badge variant={statusVariant(ini.status)}>
                          {ini.status.charAt(0) + ini.status.slice(1).toLowerCase()}
                        </Badge>
                      </div>
                      {ini.description && (
                        <p className="text-xs text-[var(--text-muted)] line-clamp-2 mb-2">{ini.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-[var(--text-muted)]">
                        {ini.objective && (
                          <span>Objective: {ini.objective.title}</span>
                        )}
                        <span>{ini.projects.length} project{ini.projects.length !== 1 ? "s" : ""}</span>
                        {ini.targetDate && (
                          <span>Target: {new Date(ini.targetDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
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
