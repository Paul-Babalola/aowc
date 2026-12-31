import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { writeAudit } from "@/lib/db/audit";

const closureSchema = z.object({
  summary: z.string().min(1).max(2000),
  lessonsLearned: z.string().max(2000).optional().nullable(),
  handoverNote: z.string().max(2000).optional().nullable(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, organizationId: ctx.organizationId },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (project.status === "CANCELLED") {
    return NextResponse.json({ error: "Cannot close a cancelled project" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = closureSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { summary, lessonsLearned, handoverNote } = parsed.data;

  await prisma.project.update({
    where: { id },
    data: { status: "COMPLETED", progress: 100 },
  });

  await writeAudit({
    organizationId: ctx.organizationId,
    actorId: ctx.userId,
    action: "project.closed",
    resourceType: "Project",
    resourceId: id,
    diff: { summary, lessonsLearned: lessonsLearned ?? null, handoverNote: handoverNote ?? null },
    projectId: id,
  });

  return NextResponse.json({ ok: true });
}
