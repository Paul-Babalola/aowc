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
  if (!member) return <div className="text-sm" style={{ color: "var(--text-muted)" }}>No organization found.</div>;

  const roles = await prisma.orgRole.findMany({
    where: { organizationId: member.organizationId },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    include: { _count: { select: { members: true } } },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Roles</h2>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>Manage custom roles and permissions</p>
        </div>
        <RoleForm />
      </div>

      <div className="card overflow-hidden">
        <table className="data-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Permissions</th>
              <th>Members</th>
              <th style={{ width: 48 }} />
            </tr>
          </thead>
          <tbody>
            {roles.map((role) => (
              <tr key={role.id}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontWeight: 500, color: "var(--text-primary)" }}>{role.name}</span>
                    {role.isSystem && <Badge variant="muted">System</Badge>}
                  </div>
                </td>
                <td>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {((role.permissions as string[]) ?? []).slice(0, 4).map((p) => (
                      <code key={p} style={{ fontSize: 11, background: "var(--surface-bg)", border: "1px solid var(--border)", padding: "2px 6px", borderRadius: 4, color: "var(--text-muted)" }}>
                        {p}
                      </code>
                    ))}
                    {((role.permissions as string[]) ?? []).length > 4 && (
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        +{((role.permissions as string[]) ?? []).length - 4} more
                      </span>
                    )}
                  </div>
                </td>
                <td className="muted">{role._count.members}</td>
                <td>
                  {!role.isSystem && <DeleteRoleButton roleId={role.id} roleName={role.name} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
