import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { WorkflowCard } from "@/components/workflows/workflow-card";
import { InstanceRow } from "@/components/workflows/instance-row";

export default async function WorkflowsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const { tab = "definitions" } = await searchParams;
  const orgId = ctx.member.organizationId;

  let subtitle = "Workflow definitions";
  let instancesData: Awaited<ReturnType<typeof loadInstances>> | null = null;
  let definitions: Awaited<ReturnType<typeof loadDefinitions>> | null = null;

  if (tab === "instances") {
    instancesData = await loadInstances(orgId);
    subtitle = "Monitor workflow runs";
  } else {
    definitions = await loadDefinitions(orgId);
    subtitle = `${definitions.length} workflow definition${definitions.length !== 1 ? "s" : ""}`;
  }

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Workflows</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        {tab !== "instances" && (
          <Button asChild>
            <Link href="/workflows/new">New Workflow</Link>
          </Button>
        )}
      </div>

      <Tabs active={tab === "instances" ? "instances" : "definitions"} />

      {tab === "instances" && instancesData && (
        <div className="card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                {["Run", "Status", "Trigger", "Started", "Ended", "Issues"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {instancesData.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "var(--text-muted)", padding: "48px 16px" }}>
                    No workflow runs yet. Publish a workflow and start a run.
                  </td>
                </tr>
              ) : (
                instancesData.map((inst) => (
                  <InstanceRow
                    key={inst.id}
                    id={inst.id}
                    title={inst.title}
                    definitionName={inst.definition.name}
                    status={inst.status}
                    triggerType={inst.triggerType}
                    startedAt={inst.startedAt.toISOString()}
                    completedAt={inst.completedAt?.toISOString()}
                    exceptionCount={inst._count.exceptions}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab !== "instances" && definitions && (
        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {definitions.length === 0 ? (
            <div className="col-span-3 empty-state">
              <p style={{ color: "var(--text-muted)", marginBottom: 12 }}>No workflows yet. Create your first.</p>
              <Button asChild>
                <Link href="/workflows/new">New Workflow</Link>
              </Button>
            </div>
          ) : (
            definitions.map((def) => (
              <WorkflowCard
                key={def.id}
                id={def.id}
                name={def.name}
                description={def.description}
                status={def.status}
                version={def.version}
                instanceCount={def._count.instances}
                publishedAt={def.publishedAt?.toISOString()}
                updatedAt={def.updatedAt.toISOString()}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

async function loadInstances(orgId: string) {
  const defIds = await prisma.workflowDefinition
    .findMany({ where: { organizationId: orgId }, select: { id: true } })
    .then((ds) => ds.map((d) => d.id));

  return prisma.workflowInstance.findMany({
    where: { definitionId: { in: defIds } },
    orderBy: { startedAt: "desc" },
    take: 50,
    include: {
      definition: { select: { name: true } },
      _count: { select: { exceptions: true } },
    },
  });
}

async function loadDefinitions(orgId: string) {
  return prisma.workflowDefinition.findMany({
    where: { organizationId: orgId },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { instances: true } } },
  });
}

function Tabs({ active }: { active: "definitions" | "instances" }) {
  return (
    <nav className="tabs">
      {[
        { key: "definitions", label: "Definitions", href: "/workflows" },
        { key: "instances", label: "Runs", href: "/workflows?tab=instances" },
      ].map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={["tab", active === t.key ? "active" : ""].join(" ")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
