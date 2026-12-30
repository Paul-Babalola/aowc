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

  if (tab === "instances") {
    const defIds = await prisma.workflowDefinition
      .findMany({ where: { organizationId: orgId }, select: { id: true } })
      .then((ds) => ds.map((d) => d.id));

    const instances = await prisma.workflowInstance.findMany({
      where: { definitionId: { in: defIds } },
      orderBy: { startedAt: "desc" },
      take: 50,
      include: {
        definition: { select: { name: true } },
        _count: { select: { exceptions: true } },
      },
    });

    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Workflows</h1>
        </div>

        <Tabs active="instances" />

        <div className="mt-6 bg-[var(--surface-card)] border border-[var(--border)] rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-[var(--surface-bg)]">
              <tr>
                {["Run", "Status", "Trigger", "Started", "Ended", "Issues"].map((h) => (
                  <th key={h} className="text-left text-xs font-semibold text-[var(--text-muted)] py-3 px-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {instances.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-[var(--text-muted)]">
                    No workflow runs yet. Publish a workflow and start a run.
                  </td>
                </tr>
              ) : (
                instances.map((inst) => (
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
      </div>
    );
  }

  const definitions = await prisma.workflowDefinition.findMany({
    where: { organizationId: orgId },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { instances: true } } },
  });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Workflows</h1>
        <Button asChild style={{ backgroundColor: "var(--brand-primary)", color: "#fff" }}>
          <Link href="/workflows/new">New Workflow</Link>
        </Button>
      </div>

      <Tabs active="definitions" />

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {definitions.length === 0 ? (
          <div className="col-span-3 py-16 text-center">
            <p className="text-[var(--text-muted)] mb-4">No workflows yet. Create your first.</p>
            <Button asChild style={{ backgroundColor: "var(--brand-primary)", color: "#fff" }}>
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
    </div>
  );
}

function Tabs({ active }: { active: "definitions" | "instances" }) {
  return (
    <nav className="flex gap-1 border-b border-[var(--border)]">
      {[
        { key: "definitions", label: "Definitions", href: "/workflows" },
        { key: "instances", label: "Runs", href: "/workflows?tab=instances" },
      ].map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={[
            "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
            active === t.key
              ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
          ].join(" ")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
