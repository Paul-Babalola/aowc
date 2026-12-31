import React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { ProjectCard } from "@/components/projects/project-card";
import { Button } from "@/components/ui/button";
import { ProjectStatus } from "@prisma/client";

const STATUS_TABS = [
  { key: "all",       label: "All" },
  { key: "ACTIVE",    label: "Active" },
  { key: "PLANNING",  label: "Planning" },
  { key: "ON_HOLD",   label: "On Hold" },
  { key: "COMPLETED", label: "Completed" },
];

const VALID_STATUSES = Object.values(ProjectStatus);

function isValidProjectStatus(s: string): s is ProjectStatus {
  return (VALID_STATUSES as string[]).includes(s);
}

interface PageProps {
  searchParams: Promise<{ status?: string; q?: string }>;
}

export default async function ProjectsPage({ searchParams }: PageProps) {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const sp = await searchParams;
  const rawStatus = sp.status && sp.status !== "all" ? sp.status : undefined;
  const statusFilter = rawStatus && isValidProjectStatus(rawStatus) ? rawStatus : undefined;
  const q = sp.q ?? undefined;
  const activeTab = sp.status ?? "all";

  const { organizationId } = ctx.member;

  const projects = await prisma.project.findMany({
    where: {
      organizationId,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { tasks: true, members: true } },
    },
  });

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">{projects.length} project{projects.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/projects/new">
            <Plus className="h-4 w-4 mr-1" />
            New Project
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <form method="GET" className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search projects…"
            className="pl-8 pr-3 h-8 rounded-md border border-[var(--border)] text-sm bg-white text-[var(--text-primary)] w-52"
          />
          {statusFilter && <input type="hidden" name="status" value={statusFilter} />}
        </form>

        <div className="tabs" style={{ marginBottom: 0, borderBottom: "none" }}>
          {STATUS_TABS.map((tab) => (
            <Link
              key={tab.key}
              href={`/projects?status=${tab.key}${q ? `&q=${q}` : ""}`}
              className={`tab${activeTab === tab.key ? " active" : ""}`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Grid */}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="h-12 w-12 rounded-full bg-[var(--surface-bg)] flex items-center justify-center mb-4">
            <Plus className="h-6 w-6 text-[var(--text-muted)]" />
          </div>
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No projects yet</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Create your first project to get started</p>
          <Button asChild size="sm">
            <Link href="/projects/new">New Project</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              id={p.id}
              name={p.name}
              description={p.description}
              status={p.status}
              health={p.health}
              progress={p.progress}
              targetDate={p.targetDate}
              _count={p._count}
            />
          ))}
        </div>
      )}
    </div>
  );
}
