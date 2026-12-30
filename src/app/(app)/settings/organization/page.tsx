import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { OrgForm } from "@/components/settings/org-form";

export default async function OrganizationSettingsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="text-sm text-[var(--text-muted)]">No organization found.</div>;

  const org = await prisma.organization.findUnique({
    where: { id: member.organizationId },
    select: { id: true, name: true, slug: true, locale: true },
  });
  if (!org) return <div className="text-sm text-[var(--text-muted)]">Organization not found.</div>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Organisation</h2>
        <p className="text-xs text-[var(--text-muted)]">Update your organisation name and locale</p>
      </div>
      <OrgForm org={org} />
    </div>
  );
}
