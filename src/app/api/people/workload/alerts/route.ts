import { NextResponse } from "next/server";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";
import { prisma } from "@/lib/db/client";

export async function GET() {
  const ctx = await requireOrg();
  if (isNextResponse(ctx)) return ctx;

  const members = await prisma.organizationMember.findMany({
    where: { organizationId: ctx.organizationId, status: "ACTIVE" },
    select: {
      id: true,
      weeklyCapacityHours: true,
      user: { select: { name: true, email: true } },
      ownedTasks: {
        where: { statusCategory: { notIn: ["COMPLETED", "CANCELLED"] } },
        select: { id: true, title: true, dueDate: true, estimatedHours: true },
      },
    },
  });

  const alerts = members
    .map((m) => {
      const allocatedHours = m.ownedTasks.reduce(
        (sum, t) => sum + (t.estimatedHours ? Number(t.estimatedHours) : 0),
        0,
      );
      const capacity = m.weeklyCapacityHours;
      const overloadPercent = capacity > 0 ? Math.round((allocatedHours / capacity) * 100) : 0;
      const isOverloaded = overloadPercent > 120;

      // find tasks with duplicate due dates
      const dateCounts: Record<string, { count: number; titles: string[] }> = {};
      for (const t of m.ownedTasks) {
        if (!t.dueDate) continue;
        const key = t.dueDate.toISOString().slice(0, 10);
        if (!dateCounts[key]) dateCounts[key] = { count: 0, titles: [] };
        dateCounts[key].count++;
        dateCounts[key].titles.push(t.title);
      }
      const conflicts = Object.entries(dateCounts)
        .filter(([, v]) => v.count >= 2)
        .map(([date, v]) => ({ date, tasks: v.titles }));

      if (!isOverloaded && conflicts.length === 0) return null;

      return {
        memberId: m.id,
        memberName: m.user.name ?? m.user.email,
        allocatedHours,
        capacityHours: capacity,
        overloadPercent,
        isOverloaded,
        conflicts,
      };
    })
    .filter(Boolean);

  return NextResponse.json(alerts);
}
