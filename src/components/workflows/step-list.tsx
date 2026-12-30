"use client";

interface Step {
  id: string;
  name: string;
  type: string;
  description?: string;
  assigneeId?: string;
  durationDays?: number;
}

interface StepListProps {
  steps: Step[];
  currentStepId?: string | null;
  completedStepIds?: string[];
}

export function StepList({ steps, currentStepId, completedStepIds = [] }: StepListProps) {
  if (steps.length === 0) {
    return (
      <div className="text-sm text-[var(--text-muted)] py-4 text-center">
        No steps defined yet
      </div>
    );
  }

  return (
    <ol className="relative border-l border-[var(--border)] ml-3 space-y-4">
      {steps.map((step, i) => {
        const isCompleted = completedStepIds.includes(step.id);
        const isCurrent = step.id === currentStepId;
        const isPending = !isCompleted && !isCurrent;

        return (
          <li key={step.id} className="pl-6 relative">
            <span
              className={[
                "absolute -left-2 w-4 h-4 rounded-full border-2 flex items-center justify-center text-xs font-bold",
                isCompleted
                  ? "bg-[var(--status-success)] border-[var(--status-success)] text-white"
                  : isCurrent
                  ? "bg-[var(--brand-primary)] border-[var(--brand-primary)] text-white"
                  : "bg-white border-[var(--border)] text-[var(--text-muted)]",
              ].join(" ")}
            >
              {isCompleted ? "✓" : i + 1}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={[
                    "font-medium text-sm",
                    isCurrent
                      ? "text-[var(--brand-primary)]"
                      : isPending
                      ? "text-[var(--text-muted)]"
                      : "text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  {step.name}
                </span>
                <span className="text-xs bg-[var(--surface-bg)] text-[var(--text-muted)] px-1.5 py-0.5 rounded">
                  {step.type}
                </span>
              </div>
              {step.description && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{step.description}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
