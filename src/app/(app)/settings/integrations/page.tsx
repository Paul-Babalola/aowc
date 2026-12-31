import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { IntegrationsList } from "@/components/settings/integration-card";

export default async function IntegrationsPage() {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const integrations = await prisma.integrationConfig.findMany({
    where: { organizationId: ctx.member.organizationId },
    select: { id: true, provider: true, isActive: true, config: true },
  });

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Integrations</h1>
          <p className="page-subtitle">Connect AOWP with your existing tools</p>
        </div>
      </div>
      <IntegrationsList initialIntegrations={integrations as { id: string; provider: string; isActive: boolean; config: Record<string, unknown> }[]} />
    </div>
  );
}
