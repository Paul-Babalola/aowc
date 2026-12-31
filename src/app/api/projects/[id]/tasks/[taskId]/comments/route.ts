import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { sendNotification } from "@/lib/db/notify";

type Params = Promise<{ id: string; taskId: string }>;

export async function GET(_req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { taskId } = await params;

  const comments = await prisma.comment.findMany({
    where: { taskId },
    orderBy: { createdAt: "asc" },
  });

  const authorIds = [...new Set(comments.map((c) => c.authorId))];
  const users = await prisma.user.findMany({
    where: { id: { in: authorIds } },
    select: { id: true, name: true, email: true },
  });
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  return NextResponse.json(
    comments.map((c) => ({
      ...c,
      authorName: userMap[c.authorId]?.name ?? userMap[c.authorId]?.email ?? "Unknown",
    }))
  );
}

export async function POST(req: NextRequest, { params }: { params: Params }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id: projectId, taskId } = await params;
  const { body } = await req.json();

  if (!body?.trim()) {
    return NextResponse.json({ error: "Body is required" }, { status: 400 });
  }

  const task = await prisma.task.findFirst({
    where: { id: taskId },
    include: { ownerMember: { select: { userId: true } } },
  });

  const comment = await prisma.comment.create({
    data: { taskId, authorId: ctx.userId, body: body.trim() },
  });

  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { name: true, email: true },
  });

  // Notify task owner of new comment
  if (task?.ownerMember?.userId) {
    void sendNotification({
      organizationId: ctx.organizationId,
      recipientId: task.ownerMember.userId,
      senderId: ctx.userId,
      type: "task.comment",
      title: `${user?.name ?? user?.email ?? "Someone"} commented on a task`,
      body: task.title,
      link: `/projects/${projectId}/tasks/${taskId}`,
    });
  }

  return NextResponse.json(
    { ...comment, authorName: user?.name ?? user?.email ?? "Unknown" },
    { status: 201 }
  );
}
