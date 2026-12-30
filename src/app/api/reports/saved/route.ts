import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  type: z.enum(["PROJECT_HEALTH", "TASK_SUMMARY", "WORKFLOW_SUMMARY", "AUDIT_EXPORT"]),
  schedule: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY"]).default("NONE"),
  description: z.string().optional(),
  isShared: z.boolean().default(false),
});

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const configs = await prisma.reportConfig.findMany({
    where: { organizationId: ctx.organizationId },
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

  const { name, type, schedule, description, isShared } = parsed.data;

  const config = await prisma.reportConfig.create({
    data: {
      organizationId: ctx.organizationId,
      name,
      description,
      createdById: ctx.userId,
      isShared: isShared ?? false,
      configJson: { type, schedule },
    },
  });

  return NextResponse.json(config, { status: 201 });
}
