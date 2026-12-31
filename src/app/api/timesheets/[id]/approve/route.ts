import { NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const perms: string[] = ctx.permissions;
  const canApprove =
    perms.includes("*") ||
    perms.includes("settings:org") ||
    perms.includes("MANAGE_MEMBERS") ||
    perms.includes("members:remove");
  if (!canApprove) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const timesheet = await prisma.timesheet.findFirst({ where: { id } });
  if (!timesheet) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const reject = (body as { reject?: boolean }).reject === true;

  const updated = await prisma.timesheet.update({
    where: { id },
    data: {
      status: reject ? "REJECTED" : "APPROVED",
      approvedAt: reject ? null : new Date(),
      approvedById: reject ? null : ctx.userId,
      rejectedAt: reject ? new Date() : null,
    },
  });

  return NextResponse.json({ timesheet: updated });
}
