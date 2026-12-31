import { NextResponse } from "next/server";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

type Params = { params: Promise<{ id: string; krId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { krId } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  type KRStatus = "ON_TRACK" | "AT_RISK" | "BEHIND" | "ACHIEVED";
  const VALID_STATUSES: KRStatus[] = ["ON_TRACK", "AT_RISK", "BEHIND", "ACHIEVED"];

  const body = await req.json();
  const { currentValue, status, title, targetValue, unit, dueDate } = body as {
    currentValue?: number;
    status?: KRStatus;
    title?: string;
    targetValue?: number;
    unit?: string;
    dueDate?: string;
  };

  const validStatus = status && VALID_STATUSES.includes(status) ? status : undefined;

  const keyResult = await prisma.keyResult.update({
    where: { id: krId },
    data: {
      ...(currentValue != null && { currentValue }),
      ...(validStatus && { status: validStatus }),
      ...(title && { title }),
      ...(targetValue != null && { targetValue }),
      ...(unit !== undefined && { unit }),
      ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
    },
  });

  return NextResponse.json({ keyResult });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { krId } = await params;
  const session = await getSessionWithMember();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await prisma.keyResult.delete({ where: { id: krId } });
  return NextResponse.json({ ok: true });
}
