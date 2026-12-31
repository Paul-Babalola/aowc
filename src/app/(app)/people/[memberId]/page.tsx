import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { MemberProfile } from "@/components/people/member-profile";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";

interface PageProps {
  params: Promise<{ memberId: string }>;
}

export default async function MemberPage({ params }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { memberId } = await params;

  const activeMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!activeMember) redirect("/people");

  const orgId = activeMember.organizationId;

  const [member, roles, departments] = await Promise.all([
    prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId: orgId },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        role: true,
        department: true,
        team: true,
      },
    }),
    prisma.orgRole.findMany({ where: { organizationId: orgId }, orderBy: { name: "asc" } }),
    prisma.department.findMany({ where: { organizationId: orgId }, orderBy: { name: "asc" } }),
  ]);

  if (!member) notFound();

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/people">
            <ChevronLeft className="h-4 w-4" />
            People
          </Link>
        </Button>
      </div>

      <MemberProfile
        id={member.id}
        name={member.user.name}
        email={member.user.email}
        avatarUrl={member.user.avatarUrl}
        roleName={member.role.name}
        roleId={member.roleId}
        departmentName={member.department?.name}
        departmentId={member.departmentId}
        positionTitle={member.positionTitle}
        status={member.status}
        joinedAt={member.joinedAt.toISOString()}
        team={member.team}
        roles={roles.map((r) => ({ id: r.id, name: r.name }))}
        departments={departments.map((d) => ({ id: d.id, name: d.name }))}
        memberUserId={member.user.id}
        currentUserId={user.id}
      />
    </div>
  );
}
