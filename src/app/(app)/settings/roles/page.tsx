import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";
import { RoleForm } from "@/components/settings/role-form";
import { DeleteRoleButton } from "@/components/settings/delete-role-button";

export default async function RolesSettingsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="text-sm text-[var(--text-muted)]">No organization found.</div>;

  const roles = await prisma.orgRole.findMany({
    where: { organizationId: member.organizationId },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    include: { _count: { select: { members: true } } },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Roles</h2>
          <p className="text-xs text-[var(--text-muted)]">Manage custom roles and permissions</p>
        </div>
        <RoleForm />
      </div>

      <div className="rounded-xl border border-[var(--border)] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[var(--surface-bg)] border-b border-[var(--border)]">
              <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Role</th>
              <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Permissions</th>
              <th className="text-left px-4 py-2.5 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">Members</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {roles.map((role, i) => (
              <tr key={role.id} className={i > 0 ? "border-t border-[var(--border)]" : ""}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[var(--text-primary)]">{role.name}</span>
                    {role.isSystem && <Badge variant="muted" className="text-xs">System</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {((role.permissions as string[]) ?? []).slice(0, 4).map((p) => (
                      <code key={p} className="text-xs bg-[var(--surface-bg)] border border-[var(--border)] px-1.5 py-0.5 rounded text-[var(--text-muted)]">
                        {p}
                      </code>
                    ))}
                    {((role.permissions as string[]) ?? []).length > 4 && (
                      <span className="text-xs text-[var(--text-muted)]">+{(role.permissions as string[]).length - 4} more</span>
                    )}
                    {((role.permissions as string[]) ?? []).length === 0 && (
                      <span className="text-xs text-[var(--text-muted)]">No permissions</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-[var(--text-muted)]">{role._count.members}</td>
                <td className="px-4 py-3 text-right">
                  {!role.isSystem && <DeleteRoleButton roleId={role.id} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
