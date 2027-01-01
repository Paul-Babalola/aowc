import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

interface PageProps {
  searchParams: Promise<{
    page?: string;
    action?: string;
    actor?: string;
    resourceType?: string;
    from?: string;
    to?: string;
  }>;
}

const RESOURCE_TYPES = [
  "Project", "Task", "Proposal", "Workflow", "WorkflowInstance",
  "Knowledge", "Organization", "User", "Role",
];

export default async function AuditLogPage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1"));
  const actionFilter = sp.action?.trim() || undefined;
  const actorFilter = sp.actor?.trim() || undefined;
  const resourceTypeFilter = sp.resourceType?.trim() || undefined;
  const fromFilter = sp.from?.trim() || undefined;
  const toFilter = sp.to?.trim() || undefined;
  const pageSize = 50;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) {
    return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;
  }

  const actorIds = actorFilter
    ? (await prisma.user.findMany({
        where: {
          OR: [
            { name: { contains: actorFilter, mode: "insensitive" } },
            { email: { contains: actorFilter, mode: "insensitive" } },
          ],
        },
        select: { id: true },
      })).map((u) => u.id)
    : undefined;

  const where = {
    organizationId: member.organizationId,
    ...(actionFilter ? { action: { contains: actionFilter, mode: "insensitive" as const } } : {}),
    ...(actorIds ? { actorId: { in: actorIds } } : {}),
    ...(resourceTypeFilter ? { resourceType: resourceTypeFilter } : {}),
    ...((fromFilter || toFilter)
      ? {
          createdAt: {
            ...(fromFilter ? { gte: new Date(fromFilter) } : {}),
            ...(toFilter ? { lte: new Date(`${toFilter}T23:59:59Z`) } : {}),
          },
        }
      : {}),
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
    if (actorFilter) params.set("actor", actorFilter);
    if (resourceTypeFilter) params.set("resourceType", resourceTypeFilter);
    if (fromFilter) params.set("from", fromFilter);
    if (toFilter) params.set("to", toFilter);
    return `?${params.toString()}`;
  }

  const exportParams = new URLSearchParams({ type: "audit" });
  if (fromFilter) exportParams.set("from", fromFilter);
  if (toFilter) exportParams.set("to", toFilter);
  const exportHref = `/api/reports/export?${exportParams.toString()}`;

  const hasFilters = actionFilter || actorFilter || resourceTypeFilter || fromFilter || toFilter;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Audit Log</h2>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {total} event{total !== 1 ? "s" : ""} — append-only immutable trail
          </p>
        </div>
        <a
          href={exportHref}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--surface-hover)]"
          style={{ borderColor: "var(--border)", color: "var(--text-secondary)" }}
        >
          Export CSV
        </a>
      </div>

      {/* Filters */}
      <form method="GET" className="flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-[var(--text-muted)]">Action</label>
          <input
            name="action"
            defaultValue={actionFilter}
            placeholder="e.g. project.create"
            className="h-8 rounded-lg border px-2.5 text-xs outline-none focus:border-[var(--brand-primary)]"
            style={{ borderColor: "var(--border)", background: "var(--surface-card)", color: "var(--text-primary)", width: 160 }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-[var(--text-muted)]">Actor</label>
          <input
            name="actor"
            defaultValue={actorFilter}
            placeholder="Name or email"
            className="h-8 rounded-lg border px-2.5 text-xs outline-none focus:border-[var(--brand-primary)]"
            style={{ borderColor: "var(--border)", background: "var(--surface-card)", color: "var(--text-primary)", width: 160 }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-[var(--text-muted)]">Resource type</label>
          <select
            name="resourceType"
            defaultValue={resourceTypeFilter ?? ""}
            className="h-8 rounded-lg border px-2.5 text-xs outline-none focus:border-[var(--brand-primary)]"
            style={{ borderColor: "var(--border)", background: "var(--surface-card)", color: "var(--text-primary)", width: 140 }}
          >
            <option value="">All types</option>
            {RESOURCE_TYPES.map((rt) => (
              <option key={rt} value={rt}>{rt}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-[var(--text-muted)]">From</label>
          <input
            name="from"
            type="date"
            defaultValue={fromFilter}
            className="h-8 rounded-lg border px-2.5 text-xs outline-none focus:border-[var(--brand-primary)]"
            style={{ borderColor: "var(--border)", background: "var(--surface-card)", color: "var(--text-primary)", width: 140 }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-[var(--text-muted)]">To</label>
          <input
            name="to"
            type="date"
            defaultValue={toFilter}
            className="h-8 rounded-lg border px-2.5 text-xs outline-none focus:border-[var(--brand-primary)]"
            style={{ borderColor: "var(--border)", background: "var(--surface-card)", color: "var(--text-primary)", width: 140 }}
          />
        </div>
        <button
          type="submit"
          className="h-8 rounded-lg px-3 text-xs font-medium text-white"
          style={{ background: "var(--brand-primary)" }}
        >
          Filter
        </button>
        {hasFilters && (
          <Link
            href="/settings/audit"
            className="h-8 flex items-center rounded-lg px-3 text-xs font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            Clear
          </Link>
        )}
      </form>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 150 }}>Time</th>
              <th style={{ width: 160 }}>Actor</th>
              <th style={{ width: 180 }}>Action</th>
              <th style={{ width: 130 }}>Resource</th>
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
                  No audit events match these filters.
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
                  <td className="text-xs text-[var(--text-muted)] max-w-xs truncate">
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
          <span>Page {page} of {totalPages} ({total} total)</span>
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
