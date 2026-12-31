import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { sendNotification } from "@/lib/db/notify";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId } = await params;

  const project = await prisma.project.findFirst({ where: { id: projectId, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const blockers = await prisma.blocker.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(blockers);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId } = await params;

  const project = await prisma.project.findFirst({ where: { id: projectId, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  if (!body.title?.trim()) return NextResponse.json({ error: "Title is required" }, { status: 400 });

  const blocker = await prisma.blocker.create({
    data: {
      projectId,
      taskId: body.taskId || null,
      title: body.title.trim(),
      description: body.description || null,
      impact: body.impact || null,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      raisedById: ctx.userId,
      ownerId: body.ownerId || ctx.memberId,
      status: "OPEN",
    },
  });

  // Notify assigned owner if someone else raised the blocker
  if (body.ownerId) {
    const ownerMember = await prisma.organizationMember.findUnique({
      where: { id: body.ownerId },
      select: { userId: true },
    });
    if (ownerMember) {
      void sendNotification({
        organizationId: ctx.organizationId,
        recipientId: ownerMember.userId,
        senderId: ctx.userId,
        type: "blocker.assigned",
        title: "A blocker was assigned to you",
        body: `${project.name}: ${body.title.trim()}`,
        link: `/projects/${projectId}/blockers`,
      });
    }
  }

  return NextResponse.json(blocker, { status: 201 });
}
