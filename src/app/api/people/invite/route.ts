import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

const inviteSchema = z.object({
  email: z.string().email(),
  roleId: z.string().min(1),
  departmentId: z.string().optional().nullable(),
  positionTitle: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const body = await req.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { email, roleId, departmentId, positionTitle } = parsed.data;

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await prisma.invitation.create({
    data: {
      organizationId: ctx.organizationId,
      email: email.toLowerCase().trim(),
      roleId,
      departmentId: departmentId ?? null,
      positionTitle: positionTitle ?? null,
      invitedById: ctx.userId,
      expiresAt,
    },
  });

  return NextResponse.json(invitation, { status: 201 });
}
