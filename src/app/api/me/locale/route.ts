import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { getSession } from "@/lib/auth/session";

export async function PATCH(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const locale = body.locale === "fr" ? "fr" : "en";
  await prisma.user.update({ where: { id: user.id }, data: { locale } });
  return NextResponse.json({ locale });
}
