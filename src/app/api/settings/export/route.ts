import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";
import { buildReportPdf, type PdfRow } from "@/lib/pdf/generator";
import { runOrgExport } from "@/lib/export/org-export";

const createJobSchema = z.object({
  format: z.enum(["json", "csv"]).default("json"),
  categories: z.array(z.string()).default(["all"]),
});

type Category = "all" | "projects" | "tasks" | "members" | "workflows" | "proposals" | "audit" | "templates";

function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const h = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [h.join(","), ...rows.map((r) => h.map((k) => esc(r[k])).join(","))].join("\r\n");
}

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.ROLES_MANAGE);
  if (denied) return denied;

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") ?? "json";
  const category = (sp.get("category") ?? "all") as Category;
  const orgId = ctx.organizationId;

  const want = (c: Category) => category === "all" || category === c;

  const [org, projects, tasks, members, workflows, proposals, auditLogs, templates] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { id: true, name: true, createdAt: true },
    }),
    want("projects")
      ? prisma.project.findMany({
          where: { organizationId: orgId, isTemplate: false },
          select: { id: true, name: true, status: true, health: true, startDate: true, targetDate: true, createdAt: true },
        })
      : [],
    want("tasks")
      ? prisma.task.findMany({
          where: { project: { organizationId: orgId } },
          select: { id: true, title: true, status: true, priority: true, dueDate: true, createdAt: true },
          take: 5000,
        })
      : [],
    want("members")
      ? prisma.organizationMember.findMany({
          where: { organizationId: orgId },
          select: {
            id: true, positionTitle: true, status: true, joinedAt: true,
            user: { select: { name: true, email: true } },
          },
        })
      : [],
    want("workflows")
      ? prisma.workflowDefinition.findMany({
          where: { organizationId: orgId },
          select: { id: true, name: true, status: true, createdAt: true },
        })
      : [],
    want("proposals")
      ? prisma.proposal.findMany({
          where: { organizationId: orgId },
          select: { id: true, title: true, status: true, type: true, createdAt: true },
        })
      : [],
    want("audit")
      ? prisma.auditLog.findMany({
          where: { organizationId: orgId },
          orderBy: { createdAt: "desc" },
          take: 10000,
          select: { id: true, action: true, resourceType: true, resourceId: true, createdAt: true },
        })
      : [],
    want("templates")
      ? prisma.project.findMany({
          where: { organizationId: orgId, isTemplate: true },
          select: { id: true, name: true, createdAt: true },
        })
      : [],
  ]);

  void writeAudit({
    organizationId: orgId,
    actorId: ctx.userId,
    action: "org.data.export",
    resourceType: "Organization",
    resourceId: orgId,
    diff: { format, category },
  });

  const flatMembers = (members as Array<{ id: string; positionTitle: string | null; status: string; joinedAt: Date; user: { name: string | null; email: string } }>).map((m) => ({
    id: m.id,
    name: m.user.name ?? "",
    email: m.user.email,
    positionTitle: m.positionTitle ?? "",
    status: m.status,
    joinedAt: m.joinedAt.toISOString(),
  }));

  const serializeDate = <T extends { createdAt: Date }>(items: T[]) =>
    items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() }));

  const payload = {
    exportedAt: new Date().toISOString(),
    org,
    projects: serializeDate(projects as Array<{ id: string; name: string; status: string; health: string | null; startDate: Date | null; targetDate: Date | null; createdAt: Date }>).map((p) => ({ ...p, startDate: (p as { startDate: Date | null }).startDate?.toString() ?? "", targetDate: (p as { targetDate: Date | null }).targetDate?.toString() ?? "" })),
    tasks: serializeDate(tasks as Array<{ id: string; title: string; status: string; priority: string; dueDate: Date | null; createdAt: Date }>).map((t) => ({ ...t, dueDate: (t as { dueDate: Date | null }).dueDate?.toString() ?? "" })),
    members: flatMembers,
    workflows: serializeDate(workflows as Array<{ id: string; name: string; status: string; createdAt: Date }>),
    proposals: serializeDate(proposals as Array<{ id: string; title: string; status: string; type: string; createdAt: Date }>),
    auditLogs: serializeDate(auditLogs as Array<{ id: string; action: string; resourceType: string; resourceId: string; createdAt: Date }>),
    templates: serializeDate(templates as Array<{ id: string; name: string; createdAt: Date }>),
  };

  if (format === "json") {
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="org-export-${orgId}.json"`,
      },
    });
  }

  if (format === "csv") {
    const sections = [
      `# PROJECTS\n${toCSV(payload.projects as unknown as Record<string, unknown>[])}\n`,
      `# MEMBERS\n${toCSV(payload.members as unknown as Record<string, unknown>[])}\n`,
      `# TASKS\n${toCSV(payload.tasks as unknown as Record<string, unknown>[])}\n`,
      `# PROPOSALS\n${toCSV(payload.proposals as unknown as Record<string, unknown>[])}\n`,
      `# WORKFLOWS\n${toCSV(payload.workflows as unknown as Record<string, unknown>[])}\n`,
    ].join("\n");
    return new NextResponse(sections, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="org-export-${orgId}.csv"`,
      },
    });
  }

  if (format === "pdf") {
    const rows: PdfRow[] = [
      ...payload.projects.map((p) => ({ Type: "Project", ID: p.id, Name: p.name, Status: p.status, Created: p.createdAt })),
      ...payload.proposals.map((p) => ({ Type: "Proposal", ID: p.id, Name: p.title, Status: p.status, Created: p.createdAt })),
      ...payload.workflows.map((w) => ({ Type: "Workflow", ID: w.id, Name: w.name, Status: w.status, Created: w.createdAt })),
    ];
    const buf = buildReportPdf(`Organization Export — ${org?.name ?? orgId}`, rows);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="org-export-${orgId}.pdf"`,
      },
    });
  }

  return NextResponse.json({ error: "Invalid format. Use: json, csv, pdf" }, { status: 400 });
}

/** Async export — creates an ExportJob and runs it in the background. Returns 202 + jobId. */
export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.ROLES_MANAGE);
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const parsed = createJobSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const job = await prisma.exportJob.create({
    data: {
      organizationId: ctx.organizationId,
      requestedById: ctx.userId,
      format: parsed.data.format,
      categories: parsed.data.categories,
      status: "PENDING",
    },
  });

  void writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "org.export.requested",
    resourceType: "ExportJob",
    resourceId: job.id,
    diff: { format: job.format, categories: job.categories },
  });

  // Run export asynchronously (fire-and-forget; status polled via GET /export/[jobId])
  void runOrgExport(job.id).catch(async (err) => {
    await prisma.exportJob.update({
      where: { id: job.id },
      data: { status: "FAILED", errorMessage: String(err) },
    });
  });

  return NextResponse.json({ jobId: job.id }, { status: 202 });
}
