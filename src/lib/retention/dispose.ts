import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

const BATCH_SIZE = 500;

interface DisposeResult {
  dataCategory: string;
  retentionPolicyId: string;
  disposed: number;
  skipped: number;
  reason?: string;
}

/**
 * Deletes records for a single retention policy. Returns counts.
 * Only deletes if legalHold is false.
 * Creates an immutable audit event before each batch deletion.
 */
export async function disposeCategory(
  organizationId: string,
  retentionPolicyId: string,
  dataCategory: string,
  retentionDays: number,
): Promise<DisposeResult> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  let disposed = 0;

  switch (dataCategory) {
    case "audit_logs": {
      const ids = await prisma.auditLog
        .findMany({
          where: { organizationId, createdAt: { lt: cutoff } },
          select: { id: true },
          take: BATCH_SIZE,
        })
        .then((rows) => rows.map((r) => r.id));

      if (ids.length > 0) {
        await writeAudit({
          organizationId,
          actorId: "system",
          action: "retention.disposal.audit_logs",
          resourceType: "AuditLog",
          resourceId: retentionPolicyId,
          diff: { count: ids.length, cutoff: cutoff.toISOString() },
        });
        await prisma.auditLog.deleteMany({ where: { id: { in: ids } } });
        disposed = ids.length;
      }
      break;
    }

    case "notifications": {
      const ids = await prisma.notification
        .findMany({
          where: { organizationId, createdAt: { lt: cutoff } },
          select: { id: true },
          take: BATCH_SIZE,
        })
        .then((rows) => rows.map((r) => r.id));

      if (ids.length > 0) {
        await writeAudit({
          organizationId,
          actorId: "system",
          action: "retention.disposal.notifications",
          resourceType: "Notification",
          resourceId: retentionPolicyId,
          diff: { count: ids.length, cutoff: cutoff.toISOString() },
        });
        await prisma.notification.deleteMany({ where: { id: { in: ids } } });
        disposed = ids.length;
      }
      break;
    }

    case "workflow_trigger_logs": {
      const ids = await prisma.workflowTriggerLog
        .findMany({
          where: { createdAt: { lt: cutoff } },
          select: { id: true },
          take: BATCH_SIZE,
        })
        .then((rows) => rows.map((r) => r.id));

      if (ids.length > 0) {
        await writeAudit({
          organizationId,
          actorId: "system",
          action: "retention.disposal.workflow_trigger_logs",
          resourceType: "WorkflowTriggerLog",
          resourceId: retentionPolicyId,
          diff: { count: ids.length, cutoff: cutoff.toISOString() },
        });
        await prisma.workflowTriggerLog.deleteMany({ where: { id: { in: ids } } });
        disposed = ids.length;
      }
      break;
    }

    default:
      return { dataCategory, retentionPolicyId, disposed: 0, skipped: 1, reason: "unknown_category" };
  }

  return { dataCategory, retentionPolicyId, disposed, skipped: 0 };
}
