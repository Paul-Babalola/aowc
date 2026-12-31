import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string; docId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, docId } = await params;

  const doc = await prisma.projectDocument.findFirst({
    where: { id: docId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const versions = await prisma.documentVersion.findMany({
    where: { documentId: docId },
    orderBy: { version: "desc" },
  });
  return NextResponse.json(versions);
}

const postSchema = z.object({
  url: z.string().url(),
  name: z.string().min(1),
  note: z.string().optional().nullable(),
});

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const { id: projectId, docId } = await params;

  const doc = await prisma.projectDocument.findFirst({
    where: { id: docId, projectId, project: { organizationId: ctx.organizationId } },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (doc.approvalStatus !== "PENDING" && doc.approvalStatus !== "REJECTED") {
    return NextResponse.json(
      { error: "New versions can only be uploaded when the document is pending or rejected" },
      { status: 409 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  // Archive current state as a version, then update the document
  const [, updated] = await prisma.$transaction([
    prisma.documentVersion.create({
      data: {
        documentId: docId,
        version: doc.version,
        url: doc.url,
        name: doc.name,
        uploadedById: ctx.userId,
        note: parsed.data.note ?? null,
      },
    }),
    prisma.projectDocument.update({
      where: { id: docId },
      data: {
        url: parsed.data.url,
        name: parsed.data.name,
        version: doc.version + 1,
        approvalStatus: "PENDING",
        approvedById: null,
        approvedAt: null,
        reviewNote: null,
      },
    }),
  ]);

  return NextResponse.json(updated, { status: 201 });
}
