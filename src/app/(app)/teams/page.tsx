import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { TeamCard } from "@/components/people/team-card";
import { Button } from "@/components/ui/button";

export default async function TeamsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const activeMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!activeMember) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const teams = await prisma.team.findMany({
    where: { department: { organizationId: activeMember.organizationId } },
    include: {
      department: { select: { id: true, name: true } },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Teams</h1>
          <p className="text-sm text-[var(--text-muted)]">{teams.length} team{teams.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/teams/new">
            <Plus className="h-4 w-4 mr-1" />
            New Team
          </Link>
        </Button>
      </div>

      {teams.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No teams yet</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Create your first team to organise members</p>
          <Button asChild size="sm">
            <Link href="/teams/new">New Team</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => (
            <TeamCard
              key={t.id}
              id={t.id}
              name={t.name}
              departmentName={t.department.name}
              memberCount={t._count.members}
            />
          ))}
        </div>
      )}
    </div>
  );
}
