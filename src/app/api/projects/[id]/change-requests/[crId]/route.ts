import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { writeAudit } from "@/lib/db/audit";

const updateSchema = z.object({
  status: z.enum(["DRAFT", "PENDING", "IN_REVIEW", "APPROVED", "REJECTED", "WITHDRAWN", "IMPLEMENTED"]).optional(),
  decision: z.string().optional().nullable(),
  justification: z.string().optional().nullable(),
  impactAssessment: z.string().optional().nullable(),
});

type Params = Promise<{ id: string; crId: string }>;

export async function GET(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, crId } = await params;
  const cr = await prisma.projectChangeRequest.findFirst({
    where: { id: crId, projectId: id, project: { organizationId: ctx.organizationId } },
  });
  if (!cr) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(cr);
}

export async function PATCH(req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, crId } = await params;
  const cr = await prisma.projectChangeRequest.findFirst({
    where: { id: crId, projectId: id, project: { organizationId: ctx.organizationId } },
  });
  if (!cr) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  // Approving/rejecting requires PROJECTS_UPDATE permission
  if (parsed.data.status === "APPROVED" || parsed.data.status === "REJECTED") {
    const denied = requirePermission(ctx, PERMISSIONS.PROJECTS_UPDATE);
    if (denied) return denied;
  }

  const updated = await prisma.projectChangeRequest.update({
    where: { id: crId },
    data: {
      ...parsed.data,
      reviewedById: ["APPROVED", "REJECTED"].includes(parsed.data.status ?? "") ? ctx.userId : undefined,
      decidedAt: ["APPROVED", "REJECTED"].includes(parsed.data.status ?? "") ? new Date() : undefined,
      implementedAt: parsed.data.status === "IMPLEMENTED" ? new Date() : undefined,
    },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "change_request.update",
    resourceType: "ProjectChangeRequest",
    resourceId: crId,
    diff: parsed.data,
    projectId: id,
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id, crId } = await params;
  const cr = await prisma.projectChangeRequest.findFirst({
    where: { id: crId, projectId: id, project: { organizationId: ctx.organizationId } },
  });
  if (!cr) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!["DRAFT", "WITHDRAWN"].includes(cr.status)) {
    return NextResponse.json({ error: "Only DRAFT or WITHDRAWN requests can be deleted" }, { status: 409 });
  }

  await prisma.projectChangeRequest.delete({ where: { id: crId } });
  return NextResponse.json({ ok: true });
}
