import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

interface FilterRow { field: string; operator: string; value: string; }
interface ConfigJson {
  type: string;
  fields: string[];
  filters: FilterRow[];
  groupBy?: string | null;
  sortBy?: string | null;
  sortDir?: "asc" | "desc";
}

function applyFilters(rows: Record<string, unknown>[], filters: FilterRow[]) {
  return rows.filter((row) =>
    filters.every((f) => {
      const v = String(row[f.field] ?? "").toLowerCase();
      const fv = f.value.toLowerCase();
      if (f.operator === "equals") return v === fv;
      if (f.operator === "contains") return v.includes(fv);
      if (f.operator === "is_one_of") return fv.split(",").map((s) => s.trim()).includes(v);
      if (f.operator === "before") return new Date(v) < new Date(fv);
      if (f.operator === "after") return new Date(v) > new Date(fv);
      return true;
    }),
  );
}

function pickFields(rows: Record<string, unknown>[], fields: string[]): Record<string, unknown>[] {
  if (!fields.length) return rows;
  return rows.map((r) => Object.fromEntries(fields.map((f) => [f, r[f] ?? null])));
}

function groupRows(rows: Record<string, unknown>[], key: string): Record<string, Record<string, unknown>[]> {
  const groups: Record<string, Record<string, unknown>[]> = {};
  for (const row of rows) {
    const k = String(row[key] ?? "Other");
    if (!groups[k]) groups[k] = [];
    groups[k].push(row);
  }
  return groups;
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;
  const config = await prisma.reportConfig.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const cfg = config.configJson as unknown as ConfigJson;
  const { type, fields, filters = [], groupBy, sortBy, sortDir = "asc" } = cfg;
  const orgId = ctx.organizationId;

  let rawRows: Record<string, unknown>[] = [];

  if (type === "PROJECT_HEALTH") {
    const projects = await prisma.project.findMany({
      where: { organizationId: orgId },
      select: { id: true, name: true, status: true, health: true, progress: true, startDate: true, targetDate: true, estimatedBudget: true, _count: { select: { tasks: true } } },
    });
    rawRows = projects.map((p) => ({
      id: p.id, name: p.name, status: p.status, health: p.health,
      progress: p.progress, startDate: p.startDate?.toISOString().slice(0, 10) ?? null,
      targetDate: p.targetDate?.toISOString().slice(0, 10) ?? null,
      budget: p.estimatedBudget?.toString() ?? null, activeTaskCount: p._count.tasks,
    }));
  } else if (type === "TASK_SUMMARY") {
    const tasks = await prisma.task.findMany({
      where: { project: { organizationId: orgId } },
      select: { id: true, title: true, status: true, priority: true, dueDate: true, estimatedHours: true, ownerMember: { include: { user: { select: { name: true } } } }, project: { select: { name: true } } },
      take: 2000,
    });
    rawRows = tasks.map((t) => ({
      id: t.id, title: t.title, status: t.status, priority: t.priority,
      dueDate: t.dueDate?.toISOString().slice(0, 10) ?? null,
      ownerName: t.ownerMember?.user.name ?? null,
      projectName: t.project.name, estimatedHours: t.estimatedHours?.toString() ?? null,
    }));
  } else if (type === "WORKFLOW_SUMMARY") {
    const wfs = await prisma.workflowInstance.findMany({
      where: { definition: { organizationId: orgId } },
      select: { id: true, status: true, startedAt: true, completedAt: true, definition: { select: { name: true, stepsJson: true } } },
      take: 1000,
    });
    rawRows = wfs.map((w) => ({
      id: w.id, name: w.definition.name, status: w.status,
      stepCount: (w.definition.stepsJson as unknown[])?.length ?? 0,
      startedAt: w.startedAt?.toISOString().slice(0, 10) ?? null,
      completedAt: w.completedAt?.toISOString().slice(0, 10) ?? null,
    }));
  } else if (type === "PEOPLE_WORKLOAD") {
    const members = await prisma.organizationMember.findMany({
      where: { organizationId: orgId, status: "ACTIVE" },
      select: { id: true, positionTitle: true, user: { select: { name: true, email: true } }, ownedTasks: { where: { statusCategory: { notIn: ["COMPLETED", "CANCELLED"] } }, select: { estimatedHours: true } } },
    });
    rawRows = members.map((m) => ({
      name: m.user.name ?? "—", email: m.user.email, positionTitle: m.positionTitle ?? "—",
      activeTaskCount: m.ownedTasks.length,
      estimatedHours: m.ownedTasks.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0),
    }));
  } else if (type === "PROPOSAL_STATUS") {
    const proposals = await prisma.proposal.findMany({
      where: { organizationId: orgId },
      select: { id: true, title: true, status: true, type: true, createdAt: true, updatedAt: true },
      take: 1000,
    });
    rawRows = proposals.map((p) => ({
      id: p.id, title: p.title, status: p.status, type: p.type,
      submittedAt: p.createdAt.toISOString().slice(0, 10),
      reviewedAt: p.updatedAt.toISOString().slice(0, 10),
    }));
  } else if (type === "AUDIT_EXPORT") {
    const logs = await prisma.auditLog.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
      take: 2000,
      select: { id: true, action: true, resourceType: true, resourceId: true, createdAt: true, actor: { select: { name: true } } },
    });
    rawRows = logs.map((l) => ({
      action: l.action, resourceType: l.resourceType, resourceId: l.resourceId,
      actorName: l.actor?.name ?? "—", createdAt: l.createdAt.toISOString().slice(0, 16),
    }));
  }

  // Apply filters
  let rows = applyFilters(rawRows, filters);

  // Sort
  if (sortBy) {
    rows = [...rows].sort((a, b) => {
      const av = String(a[sortBy] ?? "");
      const bv = String(b[sortBy] ?? "");
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }

  // Pick fields
  rows = pickFields(rows, fields);

  // Group
  const grouped = groupBy ? groupRows(rows, groupBy) : null;

  return NextResponse.json({ rows, grouped, groupedBy: groupBy ?? null, totalCount: rows.length, executedAt: new Date().toISOString() });
}
