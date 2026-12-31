import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; blockerId: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { blockerId } = await params;
  const body = await req.json();

  const data: Record<string, unknown> = {};
  if (body.status !== undefined) data.status = body.status;
  if (body.title !== undefined) data.title = body.title;
  if (body.description !== undefined) data.description = body.description;
  if (body.impact !== undefined) data.impact = body.impact;
  if (body.resolution !== undefined) {
    data.resolution = body.resolution;
    if (body.status === "RESOLVED") data.resolvedAt = new Date();
  }

  const blocker = await prisma.blocker.update({
    where: { id: blockerId },
    data,
  });
  return NextResponse.json(blocker);
}
