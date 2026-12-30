import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";
import { ProposalStatus } from "@prisma/client";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1),
  type: z.enum(["BOTTOM_UP", "TOP_DOWN"]),
  category: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") as ProposalStatus | null;

  const proposals = await prisma.proposal.findMany({
    where: {
      organizationId: ctx.organizationId,
      ...(status ? { status } : {}),
    },
    include: {
      submittedBy: { select: { id: true, name: true, email: true } },
      _count: { select: { reviews: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ proposals });
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const proposal = await prisma.proposal.create({
    data: {
      organizationId: ctx.organizationId,
      submittedById: ctx.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      type: parsed.data.type,
      category: parsed.data.category,
      status: "SUBMITTED",
    },
  });

  return NextResponse.json({ proposal }, { status: 201 });
}
