import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const filterSchema = z.object({
  field: z.string(),
  operator: z.string(),
  value: z.string(),
});

const createSchema = z.object({
  name: z.string().min(1).max(200),
  type: z.string(),
  fields: z.array(z.string()).default([]),
  filters: z.array(filterSchema).default([]),
  groupBy: z.string().optional().nullable(),
  sortBy: z.string().optional().nullable(),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
  schedule: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY"]).default("NONE"),
  isShared: z.boolean().default(false),
  description: z.string().optional(),
});

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const configs = await prisma.reportConfig.findMany({
    where: {
      organizationId: ctx.organizationId,
      OR: [{ createdById: ctx.userId }, { isShared: true }],
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(configs);
}

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const { name, type, fields, filters, groupBy, sortBy, sortDir, schedule, isShared, description } = parsed.data;

  const config = await prisma.reportConfig.create({
    data: {
      organizationId: ctx.organizationId,
      name,
      description: description ?? null,
      createdById: ctx.userId,
      isShared,
      configJson: { type, fields, filters, groupBy, sortBy, sortDir, schedule },
    },
  });

  return NextResponse.json(config, { status: 201 });
}
