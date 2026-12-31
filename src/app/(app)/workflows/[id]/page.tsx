import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StepList } from "@/components/workflows/step-list";
import { InstanceRow } from "@/components/workflows/instance-row";
import { SchedulePanel } from "@/components/workflows/schedule-panel";

interface Step {
  id: string;
  name: string;
  type: string;
  description?: string;
}

const statusVariant: Record<string, "default" | "muted" | "outline"> = {
  DRAFT: "muted",
  ACTIVE: "default",
  ARCHIVED: "outline",
};

export default async function WorkflowDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const { id } = await params;
  const orgId = ctx.member.organizationId;

  const definition = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: orgId },
    include: {
      _count: { select: { instances: true } },
    },
  });
  if (!definition) notFound();

  const instances = await prisma.workflowInstance.findMany({
    where: { definitionId: id },
    orderBy: { startedAt: "desc" },
    take: 10,
    include: {
      definition: { select: { name: true } },
      _count: { select: { exceptions: true } },
    },
  });

  const steps = (definition.stepsJson as unknown as Step[] | null) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{definition.name}</h1>
            <Badge variant={statusVariant[definition.status]}>{definition.status}</Badge>
            <span className="text-xs text-[var(--text-muted)]">v{definition.version}</span>
          </div>
          {definition.description && (
            <p className="text-sm text-[var(--text-muted)]">{definition.description}</p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          {definition.status !== "ARCHIVED" && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/workflows/${id}/builder`}>Edit Steps</Link>
            </Button>
          )}
          {definition.status === "ACTIVE" && (
            <StartRunButton definitionId={id} />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Total Runs" value={definition._count.instances} />
        <StatCard label="Steps" value={steps.length} />
        <StatCard
          label="Published"
          value={definition.publishedAt
            ? new Date(definition.publishedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
            : "—"}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
            <h2 className="font-semibold text-sm mb-4">Process Steps</h2>
            <StepList steps={steps} />
          </div>
          {definition.status !== "ARCHIVED" && (
            <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
              <h2 className="font-semibold text-sm mb-4">Schedule</h2>
              <SchedulePanel definitionId={id} />
            </div>
          )}
        </div>
        <div className="md:col-span-2 bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-sm">Recent Runs</h2>
            <Link href={`/workflows?tab=instances`} className="text-xs text-[var(--brand-primary)] hover:underline">
              View all
            </Link>
          </div>
          {instances.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No runs yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    {["Run", "Status", "Trigger", "Started", "Ended", "Issues"].map((h) => (
                      <th key={h} className="text-left text-xs font-semibold text-[var(--text-muted)] py-2 px-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {instances.map((inst) => (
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className="text-2xl font-bold text-[var(--text-primary)] mt-1">{value}</p>
    </div>
  );
}

function StartRunButton({ definitionId }: { definitionId: string }) {
  return (
    <Button size="sm" style={{ backgroundColor: "var(--brand-accent)", color: "var(--text-primary)" }} asChild>
      <Link href={`/workflows/${definitionId}/run`}>Start Run</Link>
    </Button>
  );
}
