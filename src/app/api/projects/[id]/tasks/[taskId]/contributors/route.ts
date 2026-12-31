import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

type Params = Promise<{ id: string; taskId: string }>;

export async function GET(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { taskId } = await params;

  const contributors = await prisma.taskContributor.findMany({
    where: { taskId },
    include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    orderBy: { addedAt: "asc" },
  });

  return NextResponse.json(contributors);
}

const addSchema = z.object({ userId: z.string(), note: z.string().optional() });

export async function POST(req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id: projectId, taskId } = await params;

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const member = await prisma.organizationMember.findFirst({
    where: { organizationId: ctx.organizationId, userId: parsed.data.userId },
  });
  if (!member) return NextResponse.json({ error: "User not in org" }, { status: 404 });

  const contributor = await prisma.taskContributor.upsert({
    where: { taskId_userId: { taskId, userId: parsed.data.userId } },
    create: { taskId, userId: parsed.data.userId, note: parsed.data.note ?? null },
    update: { note: parsed.data.note ?? null },
    include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
  });

  return NextResponse.json(contributor, { status: 201 });
}
