import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

type Params = Promise<{ id: string; taskId: string; userId: string }>;

export async function DELETE(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id: projectId, taskId, userId } = await params;

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.taskContributor.deleteMany({ where: { taskId, userId } });

  return NextResponse.json({ ok: true });
}
