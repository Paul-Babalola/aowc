import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

const schema = z.object({ slug: z.string().min(1) });

export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  // Verify user has an active membership in the target org
  const membership = await prisma.organizationMember.findFirst({
    where: {
      userId: user.id,
      status: "ACTIVE",
      organization: { slug: parsed.data.slug },
    },
    include: { organization: { select: { slug: true, name: true } } },
  });

  if (!membership) {
    return NextResponse.json({ error: "Not a member of that organization" }, { status: 403 });
  }

  const res = NextResponse.json({ ok: true, org: { name: membership.organization.name, slug: membership.organization.slug } });
  res.cookies.set({
    name: "aowp_org",
    value: membership.organization.slug,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });

  return res;
}
