import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight, Target } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KeyResultsPanel } from "@/components/objectives/key-results-panel";
import { CheckInsPanel } from "@/components/objectives/check-ins-panel";

interface PageProps {
  params: Promise<{ id: string }>;
}

function statusVariant(s: string): "success" | "muted" | "danger" | "warning" | "info" {
  if (s === "ACTIVE") return "success";
  if (s === "ACHIEVED") return "muted";
  if (s === "CANCELLED") return "danger";
  return "info";
}

function initiativeVariant(s: string): "success" | "muted" | "danger" | "warning" | "info" {
  if (s === "ACTIVE") return "success";
  if (s === "COMPLETED") return "muted";
  if (s === "ON_HOLD") return "warning";
  if (s === "CANCELLED") return "danger";
  return "info";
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

export default async function ObjectivePage({ params }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { id } = await params;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) redirect("/objectives");

  const obj = await prisma.objective.findFirst({
    where: { id, organizationId: member.organizationId },
    include: {
      initiatives: {
        include: {
          projects: {
            include: {
              project: { select: { id: true, name: true, status: true, health: true, progress: true } },
            },
          },
        },
      },
      projects: {
        include: {
          project: { select: { id: true, name: true, status: true, health: true, progress: true } },
        },
      },
      keyResults: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!obj) notFound();

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm text-[var(--text-muted)]">
        <Link href="/objectives" className="hover:text-[var(--text-primary)] transition-colors">
          Objectives
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-[var(--text-primary)] font-medium line-clamp-1">{obj.title}</span>
      </nav>

      {/* Header */}
      <div className="flex items-start gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Target className="h-5 w-5 text-[var(--brand-primary)] shrink-0" />
          <h1 className="text-xl font-semibold text-[var(--text-primary)] line-clamp-2">{obj.title}</h1>
          <Badge variant={statusVariant(obj.status)}>
            {obj.status === "ACHIEVED" ? "Achieved" : obj.status === "CANCELLED" ? "Cancelled" : "Active"}
          </Badge>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/objectives/${id}/edit`}>Edit</Link>
        </Button>
      </div>

      {/* Meta */}
      {(obj.description || obj.targetDate) && (
        <Card>
          <CardContent className="p-4 space-y-2">
            {obj.description && (
              <p className="text-sm text-[var(--text-primary)]">{obj.description}</p>
            )}
            {obj.targetDate && (
              <p className="text-xs text-[var(--text-muted)]">
                Target date:{" "}
                <span className="font-medium text-[var(--text-primary)]">
                  {new Date(obj.targetDate).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Key Results */}
      <KeyResultsPanel
        objectiveId={id}
        initialKeyResults={obj.keyResults.map((kr) => ({
          id: kr.id,
          title: kr.title,
          targetValue: Number(kr.targetValue),
          currentValue: Number(kr.currentValue),
          unit: kr.unit,
          status: kr.status as "ON_TRACK" | "AT_RISK" | "BEHIND" | "ACHIEVED",
        }))}
      />

      {/* OKR Check-ins */}
      <CheckInsPanel objectiveId={id} />

      {/* Initiatives */}
      <Card>
        <CardHeader>
          <CardTitle>Initiatives ({obj.initiatives.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {obj.initiatives.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
              No initiatives linked to this objective.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {obj.initiatives.map((init) => (
                <div key={init.id} className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium text-[var(--text-primary)]">{init.title}</span>
                    <Badge variant={initiativeVariant(init.status)}>
                      {init.status.charAt(0) + init.status.slice(1).toLowerCase().replace(/_/g, " ")}
                    </Badge>
                  </div>
                  {init.projects.length > 0 && (
                    <ul className="ml-3 space-y-1">
                      {init.projects.map(({ project: p }) => (
                        <li key={p.id} className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span className="text-[var(--text-muted)]">↳</span>
                          <Link
                            href={`/projects/${p.id}/list`}
                            className="hover:text-[var(--brand-primary)] transition-colors"
                          >
                            {p.name}
                          </Link>
                          <Badge variant={healthVariant(p.health)} className="text-[10px]">
                            {healthLabel(p.health)}
                          </Badge>
                          <span>{p.progress}%</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Direct project links */}
      <Card>
        <CardHeader>
          <CardTitle>Linked Projects ({obj.projects.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {obj.projects.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
              No projects directly linked to this objective.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th style={{ width: 120 }}>Health</th>
                  <th style={{ width: 90, textAlign: "right" }}>Progress</th>
                </tr>
              </thead>
              <tbody>
                {obj.projects.map(({ project: p }) => (
                  <tr key={p.id}>
                    <td>
                      <Link
                        href={`/projects/${p.id}/list`}
                        className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] transition-colors"
                      >
                        {p.name}
                      </Link>
                    </td>
                    <td>
                      <Badge variant={healthVariant(p.health)}>{healthLabel(p.health)}</Badge>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <span className="text-sm text-[var(--text-muted)]">{p.progress}%</span>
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
