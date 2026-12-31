import { NextResponse } from "next/server";
import type { OrgContext } from "./require-org";

// Canonical permission strings. Wildcard "*" grants all permissions (used for system/owner roles).
export const PERMISSIONS = {
  // Org membership
  MEMBERS_INVITE:  "members:invite",
  MEMBERS_REMOVE:  "members:remove",

  // Roles
  ROLES_MANAGE:    "roles:manage",

  // Projects
  PROJECTS_CREATE: "projects:create",
  PROJECTS_UPDATE: "projects:update",
  PROJECTS_DELETE: "projects:delete",

  // Tasks
  TASKS_MANAGE:    "tasks:manage",

  // Workflows
  WORKFLOWS_CREATE:  "workflows:create",
  WORKFLOWS_UPDATE:  "workflows:update",
  WORKFLOWS_PUBLISH: "workflows:publish",
  WORKFLOWS_START:   "workflows:start",

  // Proposals — creation is open to all members (PRD §7.1)
  PROPOSALS_REVIEW:  "proposals:review",
  PROPOSALS_APPROVE: "proposals:approve",

  // Knowledge
  KNOWLEDGE_MANAGE: "knowledge:manage",

  // Reports
  REPORTS_EXPORT: "reports:export",

  // Settings
  SETTINGS_ORG:       "settings:org",
  SETTINGS_RETENTION: "settings:retention",

  // Teams
  TEAMS_MANAGE: "teams:manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export function hasPermission(ctx: OrgContext, permission: Permission): boolean {
  const perms = ctx.permissions;
  return perms.includes("*") || perms.includes(permission);
}

export function requirePermission(ctx: OrgContext, permission: Permission): NextResponse | null {
  if (!hasPermission(ctx, permission)) {
    return NextResponse.json(
      { error: "Forbidden", required: permission },
      { status: 403 },
    );
  }
  return null;
}
