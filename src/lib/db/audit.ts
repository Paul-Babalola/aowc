import { prisma } from "./client";

interface AuditParams {
  organizationId?: string;
  projectId?: string;
  actorId?: string;
  action: string;
  resourceType: string;
  resourceId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  diff?: any;
  reason?: string;
  ipAddress?: string;
}

/** Append-only audit log entry — never update or delete existing entries. */
export async function writeAudit(params: AuditParams) {
  return prisma.auditLog.create({
    data: {
      organizationId: params.organizationId,
      projectId: params.projectId,
      actorId: params.actorId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      diff: params.diff ?? undefined,
      reason: params.reason,
      ipAddress: params.ipAddress,
    },
  });
}
