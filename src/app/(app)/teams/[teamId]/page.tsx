import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, Users } from "lucide-react";
import { initials } from "@/lib/utils";

interface PageProps {
  params: Promise<{ teamId: string }>;
}

export default async function TeamDetailPage({ params }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { teamId } = await params;

  const activeMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!activeMember) redirect("/teams");

  const team = await prisma.team.findFirst({
    where: { id: teamId, department: { organizationId: activeMember.organizationId } },
    include: {
      department: { select: { id: true, name: true } },
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          role: { select: { id: true, name: true } },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!team) notFound();

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/teams">
            <ChevronLeft className="h-4 w-4" />
            Teams
          </Link>
        </Button>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">{team.name}</h1>
          <p className="text-sm text-[var(--text-muted)]">{team.department.name}</p>
        </div>
        <Badge variant="outline">
          <Users className="h-3.5 w-3.5 mr-1" />
          {team.members.length} member{team.members.length !== 1 ? "s" : ""}
        </Badge>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-card)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Members</h2>
        </div>

        {team.members.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[var(--text-muted)]">No members in this team yet.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {team.members.map((m) => {
              const displayName = m.user.name ?? m.user.email;
              return (
                <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                  {m.user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.user.avatarUrl} alt={displayName} className="h-8 w-8 rounded-full object-cover" />
                  ) : (
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                      style={{ backgroundColor: "var(--brand-primary)" }}
                    >
                      {initials(displayName)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <Link href={`/people/${m.id}`} className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] transition-colors">
                      {displayName}
                    </Link>
                    <p className="text-xs text-[var(--text-muted)]">{m.user.email}</p>
                  </div>
                  <Badge variant="outline" className="shrink-0">{m.role.name}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
