import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { RetentionForm } from "@/components/settings/retention-form";

export default async function RetentionSettingsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="text-sm text-[var(--text-muted)]">No organization found.</div>;

  const policies = await prisma.retentionPolicy.findMany({
    where: { organizationId: member.organizationId },
    orderBy: { dataCategory: "asc" },
    select: { id: true, dataCategory: true, retentionDays: true, legalHold: true },
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Data Retention</h2>
        <p className="text-xs text-[var(--text-muted)]">Configure how long data is retained for each category</p>
      </div>
      <RetentionForm policies={policies} />
    </div>
  );
}
