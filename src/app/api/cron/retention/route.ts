import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { disposeCategory } from "@/lib/retention/dispose";

/**
 * Cron: enforce active retention policies.
 * For each active policy where legalHold=false, delete records older than retentionDays.
 * Idempotent — repeated runs only delete records that still exist past the cutoff.
 */
export async function GET() {
  const policies = await prisma.retentionPolicy.findMany({
    where: { legalHold: false },
    select: {
      id: true,
      organizationId: true,
      dataCategory: true,
      retentionDays: true,
    },
  });

  const results = [];
  const errors = [];

  for (const policy of policies) {
    try {
      const result = await disposeCategory(
        policy.organizationId,
        policy.id,
        policy.dataCategory,
        policy.retentionDays,
      );

      if (result.disposed > 0) {
        await prisma.disposalJob.create({
          data: {
            organizationId: policy.organizationId,
            dataCategory: policy.dataCategory,
            retentionPolicyId: policy.id,
            status: "COMPLETED",
            scheduledFor: new Date(),
            recordCount: result.disposed,
            disposedCount: result.disposed,
            completedAt: new Date(),
          },
        });
      }

      results.push(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push({ policyId: policy.id, dataCategory: policy.dataCategory, error: msg });

      await prisma.disposalJob.create({
        data: {
          organizationId: policy.organizationId,
          dataCategory: policy.dataCategory,
          retentionPolicyId: policy.id,
          status: "FAILED",
          scheduledFor: new Date(),
          errorMessage: msg,
        },
      }).catch(() => {});
    }
  }

  const totalDisposed = results.reduce((sum, r) => sum + r.disposed, 0);

  return NextResponse.json({
    policiesEvaluated: policies.length,
    totalDisposed,
    results,
    errors,
  });
}
