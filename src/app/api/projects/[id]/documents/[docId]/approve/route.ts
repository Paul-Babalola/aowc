import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string; docId: string }> };

const schema = z.object({
  action: z.enum(["submit_for_review", "approve", "reject"]),
  note: z.string().optional().nullable(),
});

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, docId } = await params;

  const doc = await prisma.projectDocument.findFirst({
    where: { id: docId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { action, note } = parsed.data;

  // approve/reject requires elevated permission
  if (action === "approve" || action === "reject") {
    const hasPermission =
      ctx.permissions.includes("*") ||
      ctx.permissions.includes("MANAGE_MEMBERS") ||
      ctx.permissions.includes("PROPOSALS_APPROVE");

    if (!hasPermission) {
      // Check if user is project manager/approver
      const projectMember = await prisma.projectMember.findFirst({
        where: { projectId, memberId: ctx.memberId, role: { in: ["MANAGER", "APPROVER"] } },
      });
      if (!projectMember) {
        return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
      }
    }
  }

  let updateData: Record<string, unknown> = {};

  if (action === "submit_for_review") {
    if (doc.approvalStatus !== "PENDING" && doc.approvalStatus !== "REJECTED") {
      return NextResponse.json({ error: "Document is not in a submittable state" }, { status: 409 });
    }
    updateData = { approvalStatus: "IN_REVIEW" };
  } else if (action === "approve") {
    if (doc.approvalStatus !== "IN_REVIEW") {
      return NextResponse.json({ error: "Document must be in review before approving" }, { status: 409 });
    }
    updateData = {
      approvalStatus: "APPROVED",
      approvedById: ctx.userId,
      approvedAt: new Date(),
      reviewNote: note ?? null,
    };
  } else {
    // reject
    if (doc.approvalStatus !== "IN_REVIEW") {
      return NextResponse.json({ error: "Document must be in review before rejecting" }, { status: 409 });
    }
    updateData = {
      approvalStatus: "REJECTED",
      reviewNote: note ?? null,
    };
  }

  const updated = await prisma.projectDocument.update({
    where: { id: docId },
    data: updateData,
  });

  return NextResponse.json(updated);
}
