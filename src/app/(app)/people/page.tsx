import React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { MemberCard } from "@/components/people/member-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PageProps {
  searchParams: Promise<{ q?: string; departmentId?: string; roleId?: string }>;
}

export default async function PeoplePage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const q = sp.q ?? undefined;
  const departmentId = sp.departmentId ?? undefined;
  const roleId = sp.roleId ?? undefined;

  const activeMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!activeMember) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const orgId = activeMember.organizationId;

  const [members, departments, roles] = await Promise.all([
    prisma.organizationMember.findMany({
      where: {
        organizationId: orgId,
        ...(departmentId ? { departmentId } : {}),
        ...(roleId ? { roleId } : {}),
        ...(q
          ? {
              OR: [
                { user: { name: { contains: q, mode: "insensitive" } } },
                { user: { email: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        role: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { joinedAt: "desc" },
    }),
    prisma.department.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    }),
    prisma.orgRole.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">People</h1>
          <p className="text-sm text-[var(--text-muted)]">{members.length} member{members.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/people/invite">
            <Plus className="h-4 w-4 mr-1" />
            Invite Member
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <form method="GET" className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search members…"
            className="pl-8 pr-3 h-8 rounded-md border border-[var(--border)] text-sm bg-white text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] w-52"
          />
          {departmentId && <input type="hidden" name="departmentId" value={departmentId} />}
          {roleId && <input type="hidden" name="roleId" value={roleId} />}
        </form>

        <div className="flex gap-1 flex-wrap">
          <Link href={`/people${q ? `?q=${q}` : ""}`}>
            <Badge variant={!departmentId ? "default" : "outline"} className="cursor-pointer hover:opacity-80">
              All Departments
            </Badge>
          </Link>
          {departments.map((d) => (
            <Link key={d.id} href={`/people?departmentId=${d.id}${q ? `&q=${q}` : ""}`}>
              <Badge variant={departmentId === d.id ? "default" : "outline"} className="cursor-pointer hover:opacity-80">
                {d.name}
              </Badge>
            </Link>
          ))}
        </div>

        {roles.length > 0 && (
          <div className="flex gap-1 flex-wrap">
            {roles.map((r) => (
              <Link key={r.id} href={`/people?roleId=${r.id}${q ? `&q=${q}` : ""}${departmentId ? `&departmentId=${departmentId}` : ""}`}>
                <Badge variant={roleId === r.id ? "info" : "muted"} className="cursor-pointer hover:opacity-80">
                  {r.name}
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </div>

      {members.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No members found</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Try adjusting your filters or invite someone new</p>
          <Button asChild size="sm">
            <Link href="/people/invite">Invite Member</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <MemberCard
              key={m.id}
              id={m.id}
              name={m.user.name}
              email={m.user.email}
              avatarUrl={m.user.avatarUrl}
              roleName={m.role.name}
              departmentName={m.department?.name}
              positionTitle={m.positionTitle}
              status={m.status}
            />
          ))}
        </div>
      )}
    </div>
  );
}
