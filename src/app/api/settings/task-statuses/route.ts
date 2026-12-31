import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

export const DEFAULT_STATUSES = [
  { key: "backlog",     label: "Backlog",     category: "NOT_STARTED" },
  { key: "todo",        label: "To Do",       category: "NOT_STARTED" },
  { key: "in_progress", label: "In Progress", category: "ACTIVE"      },
  { key: "in_review",   label: "In Review",   category: "WAITING"     },
  { key: "done",        label: "Done",        category: "COMPLETED"   },
];

const statusSchema = z.object({
  statuses: z.array(z.object({
    key: z.string().min(1).regex(/^[a-z0-9_]+$/),
    label: z.string().min(1).max(50),
    category: z.enum(["NOT_STARTED", "ACTIVE", "WAITING", "COMPLETED", "CANCELLED"]),
  })).min(1).max(20),
});

export async function GET(_req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const org = await prisma.organization.findUnique({
    where: { id: ctx.organizationId },
    select: { taskStatusConfig: true },
  });

  const config = Array.isArray(org?.taskStatusConfig) && (org.taskStatusConfig as unknown[]).length > 0
    ? org.taskStatusConfig
    : DEFAULT_STATUSES;

  return NextResponse.json({ statuses: config, defaults: DEFAULT_STATUSES });
}

export async function PATCH(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;
  const denied = requirePermission(ctx, PERMISSIONS.SETTINGS_ORG);
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });

  await prisma.organization.update({
    where: { id: ctx.organizationId },
    data: { taskStatusConfig: parsed.data.statuses as object[] },
  });

  await writeAudit({ organizationId: ctx.organizationId, actorId: ctx.userId, action: "org.taskStatuses.updated", resourceType: "Organization", resourceId: ctx.organizationId, diff: { count: parsed.data.statuses.length } });

  return NextResponse.json({ statuses: parsed.data.statuses });
}
