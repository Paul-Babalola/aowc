import { NextRequest, NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";

type Params = Promise<{ jobId: string }>;

export async function GET(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.ROLES_MANAGE);
  if (denied) return denied;

  const { jobId } = await params;
  const job = await prisma.exportJob.findFirst({
    where: { id: jobId, organizationId: ctx.organizationId },
  });
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    id: job.id,
    status: job.status,
    format: job.format,
    categories: job.categories,
    fileUrl: job.fileUrl,
    expiresAt: job.expiresAt,
    errorMessage: job.errorMessage,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
  });
}
