import { NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

export async function POST(req: Request) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const perms: string[] = ctx.permissions;
  const canApprove =
    perms.includes("*") ||
    perms.includes("settings:org") ||
    perms.includes("MANAGE_MEMBERS") ||
    perms.includes("members:remove");
  if (!canApprove) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const ids = (body as { ids?: unknown }).ids;
  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "ids must be a non-empty array" }, { status: 400 });
  }

  const timesheetIds = ids.filter((id): id is string => typeof id === "string");

  const { count } = await prisma.timesheet.updateMany({
    where: {
      id: { in: timesheetIds },
      status: "SUBMITTED",
    },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      approvedById: ctx.userId,
      rejectedAt: null,
    },
  });

  return NextResponse.json({ approved: count });
}
