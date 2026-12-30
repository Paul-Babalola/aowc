import React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { ProjectCard } from "@/components/projects/project-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STATUS_TABS = [
  { key: "all",       label: "All" },
  { key: "ACTIVE",    label: "Active" },
  { key: "PLANNING",  label: "Planning" },
  { key: "ON_HOLD",   label: "On Hold" },
  { key: "COMPLETED", label: "Completed" },
];

interface PageProps {
  searchParams: Promise<{ status?: string; q?: string }>;
}

export default async function ProjectsPage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const statusFilter = sp.status && sp.status !== "all" ? sp.status : undefined;
  const q = sp.q ?? undefined;
  const activeTab = sp.status ?? "all";

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const projects = await prisma.project.findMany({
    where: {
      organizationId: member.organizationId,
      ...(statusFilter ? { status: statusFilter as never } : {}),
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { tasks: true, members: true } },
    },
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Projects</h1>
          <p className="text-sm text-[var(--text-muted)]">{projects.length} project{projects.length !== 1 ? "s" : ""}</p>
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
            className="pl-8 pr-3 h-8 rounded-md border border-[var(--border)] text-sm bg-white text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] w-52"
          />
          {statusFilter && <input type="hidden" name="status" value={statusFilter} />}
        </form>

        <div className="flex gap-1">
          {STATUS_TABS.map((tab) => (
            <Link
              key={tab.key}
              href={`/projects?status=${tab.key}${q ? `&q=${q}` : ""}`}
            >
              <Badge
                variant={activeTab === tab.key ? "default" : "outline"}
                className="cursor-pointer hover:opacity-80 transition-opacity"
              >
                {tab.label}
              </Badge>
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
