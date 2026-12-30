import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { BuilderPanel } from "@/components/workflows/builder-panel";

interface Step {
  id: string;
  name: string;
  type: string;
  description?: string;
}

export default async function WorkflowBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const { id } = await params;

  const definition = await prisma.workflowDefinition.findFirst({
    where: { id, organizationId: ctx.member.organizationId },
  });
  if (!definition) notFound();

  const steps = (definition.stepsJson as unknown as Step[] | null) ?? [];

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-2 text-sm text-[var(--text-muted)] mb-4">
        <Link href="/workflows" className="hover:text-[var(--brand-primary)]">Workflows</Link>
        <span>/</span>
        <Link href={`/workflows/${id}`} className="hover:text-[var(--brand-primary)]">{definition.name}</Link>
        <span>/</span>
        <span>Builder</span>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{definition.name}</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Add and arrange process steps. Publish when ready to start runs.
        </p>
      </div>

      <BuilderPanel
        definitionId={id}
        initialSteps={steps}
        definitionStatus={definition.status}
      />
    </div>
  );
}
