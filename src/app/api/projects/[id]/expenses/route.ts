import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, organizationId: ctx.organizationId },
    select: { id: true },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const perms = ctx.permissions;
  const isManager = perms.includes("*") || perms.includes("MANAGE_MEMBERS");

  const expenses = await prisma.expenseRequest.findMany({
    where: {
      projectId: id,
      organizationId: ctx.organizationId,
      ...(isManager ? {} : { submittedById: ctx.userId }),
    },
    orderBy: { createdAt: "desc" },
    include: { project: { select: { id: true, name: true } } },
  });
  return NextResponse.json(expenses);
}
