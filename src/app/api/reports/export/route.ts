import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { buildReportPdf, type PdfRow } from "@/lib/pdf/generator";

type SupportedType = "projects" | "tasks" | "members" | "proposals" | "audit";

function toCSV(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ];
  return lines.join("\r\n");
}

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.REPORTS_EXPORT);
  if (denied) return denied;

  const sp = new URL(req.url).searchParams;
  const type = (sp.get("type") ?? "projects") as SupportedType;
  const format = sp.get("format") ?? "csv";
  const orgId = ctx.organizationId;

  let rows: Record<string, unknown>[] = [];
  let basename = "export";

  if (type === "projects") {
    const data = await prisma.project.findMany({
      where: { organizationId: orgId },
      select: {
        id: true, name: true, status: true, health: true, progress: true,
        startDate: true, targetDate: true, estimatedBudget: true, currency: true, createdAt: true,
      },
    });
    rows = data.map((p) => ({
      ...p,
      startDate: p.startDate?.toISOString() ?? "",
      targetDate: p.targetDate?.toISOString() ?? "",
      createdAt: p.createdAt.toISOString(),
    }));
    basename = "projects";
  } else if (type === "tasks") {
    const data = await prisma.task.findMany({
      where: { project: { organizationId: orgId } },
      select: {
        id: true, title: true, status: true, priority: true, statusCategory: true,
        estimatedHours: true, actualHours: true, dueDate: true, completedAt: true, createdAt: true,
        project: { select: { name: true } },
      },
    });
    rows = data.map((t) => ({
      id: t.id, project: t.project.name, title: t.title, status: t.status,
      priority: t.priority, category: t.statusCategory,
      estimatedHours: t.estimatedHours?.toString() ?? "",
      actualHours: t.actualHours?.toString() ?? "",
      dueDate: t.dueDate?.toISOString() ?? "",
      completedAt: t.completedAt?.toISOString() ?? "",
      createdAt: t.createdAt.toISOString(),
    }));
    basename = "tasks";
  } else if (type === "members") {
    const data = await prisma.organizationMember.findMany({
      where: { organizationId: orgId },
      select: {
        id: true, positionTitle: true, status: true, joinedAt: true,
        user: { select: { name: true, email: true } },
        role: { select: { name: true } },
        department: { select: { name: true } },
        team: { select: { name: true } },
      },
    });
    rows = data.map((m) => ({
      id: m.id, name: m.user.name ?? "", email: m.user.email, role: m.role.name,
      department: m.department?.name ?? "", team: m.team?.name ?? "",
      position: m.positionTitle ?? "", status: m.status,
      joinedAt: m.joinedAt.toISOString(),
    }));
    basename = "members";
  } else if (type === "proposals") {
    const data = await prisma.proposal.findMany({
      where: { organizationId: orgId },
      select: {
        id: true, title: true, type: true, status: true, category: true,
        currentLevel: true, createdAt: true,
        submittedBy: { select: { name: true, email: true } },
        _count: { select: { reviews: true } },
      },
    });
    rows = data.map((p) => ({
      id: p.id, title: p.title, type: p.type, status: p.status,
      category: p.category ?? "",
      submittedBy: p.submittedBy.name ?? p.submittedBy.email,
      currentLevel: p.currentLevel, reviews: p._count.reviews,
      createdAt: p.createdAt.toISOString(),
    }));
    basename = "proposals";
  } else if (type === "audit") {
    const data = await prisma.auditLog.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: {
        id: true, action: true, resourceType: true, resourceId: true,
        reason: true, createdAt: true,
        actor: { select: { name: true, email: true } },
      },
    });
    rows = data.map((a) => ({
      id: a.id, actor: a.actor?.name ?? a.actor?.email ?? "",
      action: a.action, resourceType: a.resourceType, resourceId: a.resourceId,
      reason: a.reason ?? "", createdAt: a.createdAt.toISOString(),
    }));
    basename = "audit-log";
  } else {
    return NextResponse.json(
      { error: "Invalid type. Use: projects, tasks, members, proposals, audit" },
      { status: 400 },
    );
  }

  if (format === "pdf") {
    const pdfBuf = buildReportPdf(`${type.charAt(0).toUpperCase() + type.slice(1)} Report`, rows as PdfRow[]);
    return new NextResponse(new Uint8Array(pdfBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${basename}.pdf"`,
      },
    });
  }

  const csv = toCSV(rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${basename}.csv"`,
    },
  });
}
