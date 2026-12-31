import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";
import { StepList } from "@/components/workflows/step-list";
import { InstanceActions } from "@/components/workflows/instance-actions";
import { WorkflowInstanceDocuments } from "@/components/workflows/instance-documents";

interface Step {
  id: string;
  name: string;
  type: string;
  description?: string;
}

const statusVariant: Record<string, "default" | "warning" | "outline" | "danger"> = {
  RUNNING: "default",
  PAUSED: "warning",
  WAITING_APPROVAL: "warning",
  COMPLETED: "outline",
  CANCELLED: "outline",
  FAILED: "danger",
};

const excTypeLabels: Record<string, string> = {
  MISSING_INFO: "Missing Info",
  REJECTION: "Rejection",
  UNAVAILABLE_ASSIGNEE: "Unavailable Assignee",
  OVERDUE: "Overdue",
  FAILED_CONDITION: "Failed Condition",
  INTEGRATION_FAILURE: "Integration Failure",
};

export default async function InstanceDetailPage({ params }: { params: Promise<{ instanceId: string }> }) {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const { instanceId } = await params;
  const orgId = ctx.member.organizationId;

  const instance = await prisma.workflowInstance.findFirst({
    where: { id: instanceId },
    include: {
      definition: true,
      stepHistory: { orderBy: { createdAt: "desc" } },
      exceptions: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!instance || instance.definition.organizationId !== orgId) notFound();

  const steps = (instance.definition.stepsJson as unknown as Step[]) ?? [];
  const completedStepIds = instance.stepHistory
    .filter((h) => h.action === "complete")
    .map((h) => h.stepId);

  const started = instance.startedAt.toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-[var(--text-muted)] mb-2">
            <Link href="/workflows" className="hover:text-[var(--brand-primary)]">Workflows</Link>
            <span>/</span>
            <Link href={`/workflows/${instance.definitionId}`} className="hover:text-[var(--brand-primary)]">{instance.definition.name}</Link>
            <span>/</span>
            <span>Run</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              {instance.title ?? instance.definition.name}
            </h1>
            <Badge variant={statusVariant[instance.status]}>{instance.status.replace("_", " ")}</Badge>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">Started {started} · {instance.triggerType}</p>
        </div>
        <InstanceActions instanceId={instanceId} status={instance.status} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
            <h2 className="font-semibold text-sm mb-4">Progress</h2>
            <StepList
              steps={steps}
              currentStepId={instance.currentStep}
              completedStepIds={completedStepIds}
            />
          </div>
        </div>

        <div className="md:col-span-2 space-y-4">
          {instance.exceptions.length > 0 && (
            <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
              <h2 className="font-semibold text-sm mb-3">Exceptions ({instance.exceptions.length})</h2>
              <div className="space-y-2">
                {instance.exceptions.map((exc) => (
                  <div key={exc.id} className="border border-[var(--border)] rounded p-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {excTypeLabels[exc.type] ?? exc.type}
                      </span>
                      <Badge variant={exc.status === "OPEN" ? "danger" : "outline"}>
                        {exc.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{exc.description}</p>
                    {exc.resolution && (
                      <p className="text-xs text-[var(--status-success)] mt-1">Resolution: {exc.resolution}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-[var(--surface-card)] border border-[var(--border)] rounded-lg p-4">
            <h2 className="font-semibold text-sm mb-3">Activity Log</h2>
            {instance.stepHistory.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">No activity recorded yet.</p>
            ) : (
              <ol className="space-y-2">
                {instance.stepHistory.map((h) => (
                  <li key={h.id} className="flex items-start gap-3 text-sm">
                    <span className="text-xs text-[var(--text-muted)] pt-0.5">
                      {new Date(h.createdAt).toLocaleString("en-GB", {
                        day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                      })}
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">{h.action}</span>
                    {h.note && <span className="text-[var(--text-muted)]">— {h.note}</span>}
                  </li>
                ))}
              </ol>
            )}
          </div>

          <WorkflowInstanceDocuments instanceId={instanceId} currentUserId={ctx.user.id} />
        </div>
      </div>
    </div>
  );
}
