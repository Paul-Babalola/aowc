import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Layers } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function statusVariant(s: string): "success" | "info" | "danger" | "muted" {
  if (s === "ACTIVE") return "success";
  if (s === "COMPLETED") return "muted";
  if (s === "CANCELLED") return "danger";
  return "info";
}

function healthVariant(h: string): "success" | "warning" | "danger" {
  if (h === "ON_TRACK") return "success";
  if (h === "AT_RISK") return "warning";
  return "danger";
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function InitiativeDetailPage({ params }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { id } = await params;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) redirect("/initiatives");

  const initiative = await prisma.initiative.findFirst({
    where: { id, organizationId: member.organizationId },
    include: {
      objective: { select: { id: true, title: true } },
      projects: {
        include: {
          project: { select: { id: true, name: true, status: true, health: true, progress: true, description: true } },
        },
      },
    },
  });
  if (!initiative) notFound();

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/initiatives">
            <ChevronLeft className="h-4 w-4" />
            Initiatives
          </Link>
        </Button>
      </div>

      {/* Header */}
      <div className="flex items-start gap-3">
        <Layers className="h-6 w-6 text-[var(--brand-primary)] mt-1 shrink-0" />
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap mb-1">
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">{initiative.title}</h1>
            <Badge variant={statusVariant(initiative.status)}>
              {initiative.status.charAt(0) + initiative.status.slice(1).toLowerCase()}
            </Badge>
          </div>
          {initiative.objective && (
            <p className="text-sm text-[var(--text-muted)]">
              Objective:{" "}
              <Link href={`/objectives/${initiative.objective.id}`} className="text-[var(--brand-primary)] hover:underline">
                {initiative.objective.title}
              </Link>
            </p>
          )}
          <div className="flex gap-4 mt-1 text-xs text-[var(--text-muted)]">
            {initiative.startDate && <span>Start: {new Date(initiative.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>}
            {initiative.targetDate && <span>Target: {new Date(initiative.targetDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>}
          </div>
        </div>
      </div>

      {/* Description */}
      {initiative.description && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">{initiative.description}</p>
          </CardContent>
        </Card>
      )}

      {/* Projects */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Projects ({initiative.projects.length})</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {initiative.projects.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--text-muted)]">No projects linked to this initiative yet.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th style={{ width: 120 }}>Status</th>
                  <th style={{ width: 120 }}>Health</th>
                  <th style={{ width: 100, textAlign: "right" }}>Progress</th>
                </tr>
              </thead>
              <tbody>
                {initiative.projects.map(({ project }) => (
                  <tr key={project.id}>
                    <td>
                      <Link href={`/projects/${project.id}/list`} className="text-sm font-medium text-[var(--text-primary)] hover:underline">
                        {project.name}
                      </Link>
                      {project.description && (
                        <p className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">{project.description}</p>
                      )}
                    </td>
                    <td>
                      <span className="text-xs text-[var(--text-muted)]">
                        {project.status.charAt(0) + project.status.slice(1).toLowerCase().replace("_", " ")}
                      </span>
                    </td>
                    <td>
                      <Badge variant={healthVariant(project.health)}>
                        {project.health === "ON_TRACK" ? "On Track" : project.health === "AT_RISK" ? "At Risk" : "Off Track"}
                      </Badge>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <span className="text-sm font-medium text-[var(--text-primary)]">{project.progress}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
