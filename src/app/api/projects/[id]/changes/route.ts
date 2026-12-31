import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId } = await params;

  const project = await prisma.project.findFirst({ where: { id: projectId, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const changes = await prisma.projectChangeRequest.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(changes);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId } = await params;

  const project = await prisma.project.findFirst({ where: { id: projectId, organizationId: ctx.organizationId } });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  if (!body.title?.trim() || !body.description?.trim() || !body.type) {
    return NextResponse.json({ error: "title, description and type are required" }, { status: 400 });
  }

  const change = await prisma.projectChangeRequest.create({
    data: {
      projectId,
      title: body.title.trim(),
      description: body.description.trim(),
      type: body.type,
      submittedById: ctx.userId,
      status: "PENDING",
    },
  });
  return NextResponse.json(change, { status: 201 });
}
