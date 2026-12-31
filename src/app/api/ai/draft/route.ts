import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { draftProjectStructure, draftProposalBody } from "@/lib/ai/draft";

const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("project"), name: z.string(), description: z.string() }),
  z.object({ type: z.literal("proposal"), title: z.string(), context: z.string() }),
]);

export async function POST(req: NextRequest) {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  if (parsed.data.type === "project") {
    const result = await draftProjectStructure(parsed.data.name, parsed.data.description);
    return NextResponse.json(result);
  } else {
    const text = await draftProposalBody(parsed.data.title, parsed.data.context);
    return NextResponse.json({ body: text });
  }
}
