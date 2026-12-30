import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { InviteForm } from "@/components/people/invite-form";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";

export default async function InvitePage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const activeMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!activeMember) redirect("/people");

  const orgId = activeMember.organizationId;

  const [roles, departments] = await Promise.all([
    prisma.orgRole.findMany({ where: { organizationId: orgId }, orderBy: { name: "asc" } }),
    prisma.department.findMany({ where: { organizationId: orgId }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-5 max-w-lg">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/people">
            <ChevronLeft className="h-4 w-4" />
            People
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Invite Member</h1>
        <p className="text-sm text-[var(--text-muted)]">Send an invitation to join your organization</p>
      </div>

      <InviteForm
        roles={roles.map((r) => ({ id: r.id, name: r.name }))}
        departments={departments.map((d) => ({ id: d.id, name: d.name }))}
      />
    </div>
  );
}
