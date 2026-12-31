import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

interface PageProps {
  searchParams: Promise<{ page?: string; action?: string }>;
}

export default async function AuditLogPage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1"));
  const actionFilter = sp.action ?? undefined;
  const pageSize = 50;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) {
    return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;
  }

  const where = {
    organizationId: member.organizationId,
    ...(actionFilter ? { action: actionFilter } : {}),
  };

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  function pageLink(p: number) {
    const params = new URLSearchParams();
    params.set("page", String(p));
    if (actionFilter) params.set("action", actionFilter);
    return `?${params.toString()}`;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Audit Log</h2>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">
          {total} event{total !== 1 ? "s" : ""} recorded — append-only immutable trail
        </p>
      </div>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 150 }}>Time</th>
              <th style={{ width: 160 }}>Actor</th>
              <th style={{ width: 160 }}>Action</th>
              <th style={{ width: 120 }}>Resource</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  style={{ textAlign: "center", padding: "48px 16px", color: "var(--text-muted)" }}
                >
                  No audit events recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id}>
                  <td className="text-xs text-[var(--text-muted)]">
                    {new Date(log.createdAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="text-sm">
                    {log.actor?.name ?? log.actor?.email ?? (
                      <span className="text-[var(--text-muted)]">System</span>
                    )}
                  </td>
                  <td>
                    <code className="text-xs bg-[var(--surface-bg)] px-1.5 py-0.5 rounded font-mono">
                      {log.action}
                    </code>
                  </td>
                  <td className="text-xs text-[var(--text-muted)]">
                    {log.resourceType}
                  </td>
                  <td className="text-xs text-[var(--text-muted)] max-w-xs">
                    {log.reason ?? log.resourceId}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-[var(--text-muted)]">
          <span>
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex gap-3">
            {page > 1 && (
              <Link href={pageLink(page - 1)} className="text-[var(--brand-primary)] hover:underline">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={pageLink(page + 1)} className="text-[var(--brand-primary)] hover:underline">
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
