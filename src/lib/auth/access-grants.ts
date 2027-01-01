import { prisma } from "@/lib/db/client";
import { writeAudit } from "@/lib/db/audit";

export async function isSensitiveResource(
  organizationId: string,
  resourceType: string,
  resourceId: string,
): Promise<{ sensitive: boolean; ownerId?: string }> {
  const record = await prisma.sensitiveRecord.findUnique({
    where: {
      organizationId_resourceType_resourceId: { organizationId, resourceType, resourceId },
    },
    select: { ownerId: true },
  });
  return record ? { sensitive: true, ownerId: record.ownerId } : { sensitive: false };
}

export async function hasActiveGrant(
  userId: string,
  resourceType: string,
  resourceId: string,
): Promise<boolean> {
  const now = new Date();
  const request = await prisma.accessRequest.findFirst({
    where: {
      requesterId: userId,
      resourceType,
      resourceId,
      status: "APPROVED",
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true },
  });
  return request !== null;
}

/** Returns true if the caller may access the resource (either not sensitive, or has an active grant). */
export async function checkSensitiveAccess(
  organizationId: string,
  userId: string,
  resourceType: string,
  resourceId: string,
): Promise<boolean> {
  const { sensitive } = await isSensitiveResource(organizationId, resourceType, resourceId);
  if (!sensitive) return true;
  return hasActiveGrant(userId, resourceType, resourceId);
}

export async function writeAccessAudit({
  organizationId,
  actorId,
  resourceType,
  resourceId,
}: {
  organizationId: string;
  actorId: string;
  resourceType: string;
  resourceId: string;
}): Promise<void> {
  await writeAudit({
    organizationId,
    actorId,
    action: "sensitive_record.accessed",
    resourceType,
    resourceId,
    diff: {},
  });
}
