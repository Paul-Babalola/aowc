import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const docs = await prisma.projectDocument.findMany({
    where: { projectId },
    orderBy: { uploadedAt: "desc" },
  });
  return NextResponse.json(docs);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { id: true },
  });
  if (!member) return NextResponse.json({ error: "No org membership" }, { status: 403 });

  const body = await req.json();
  const { name, url, mimeType } = body as { name: string; url: string; mimeType?: string };
  if (!name?.trim() || !url?.trim()) {
    return NextResponse.json({ error: "name and url are required" }, { status: 400 });
  }

  const doc = await prisma.projectDocument.create({
    data: {
      projectId,
      name: name.trim(),
      url: url.trim(),
      mimeType: mimeType ?? null,
      uploadedById: member.id,
    },
  });
  return NextResponse.json(doc, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const { searchParams } = new URL(req.url);
  const docId = searchParams.get("docId");
  if (!docId) return NextResponse.json({ error: "docId required" }, { status: 400 });

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { id: true },
  });
  if (!member) return NextResponse.json({ error: "No org membership" }, { status: 403 });

  const body = await req.json();
  const doc = await prisma.projectDocument.update({
    where: { id: docId },
    data: {
      approvalStatus: body.approvalStatus,
      approvedById: body.approvalStatus === "APPROVED" ? member.id : null,
      approvedAt: body.approvalStatus === "APPROVED" ? new Date() : null,
      reviewNote: body.reviewNote ?? null,
    },
  });
  return NextResponse.json(doc);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id: projectId } = await params;
  const { searchParams } = new URL(req.url);
  const docId = searchParams.get("docId");
  if (!docId) return NextResponse.json({ error: "docId required" }, { status: 400 });

  const doc = await prisma.projectDocument.findFirst({ where: { id: docId, projectId } });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.projectDocument.delete({ where: { id: docId } });
  return NextResponse.json({ ok: true });
}
