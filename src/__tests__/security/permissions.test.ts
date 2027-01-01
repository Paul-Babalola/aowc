/**
 * Permission matrix tests.
 * Verify that requirePermission returns 403 for members without the required permission,
 * and passes for members who have it.
 */
import { describe, it, expect } from "vitest";
import { requirePermission, PERMISSIONS } from "@/lib/auth/permissions";

interface MockCtx {
  userId: string;
  organizationId: string;
  role: string;
  permissions: string[];
  memberId: string;
}

function makeCtx(perms: string[]): MockCtx {
  return {
    userId: "user-1",
    organizationId: "org-1",
    role: "custom",
    permissions: perms,
    memberId: "member-1",
  };
}

describe("requirePermission", () => {
  it("returns null (allowed) when caller has the required permission", () => {
    const ctx = makeCtx([PERMISSIONS.KNOWLEDGE_MANAGE]);
    const result = requirePermission(ctx as never, PERMISSIONS.KNOWLEDGE_MANAGE);
    expect(result).toBeNull();
  });

  it("returns 403 response when caller lacks the required permission", () => {
    const ctx = makeCtx([]);
    const result = requirePermission(ctx as never, PERMISSIONS.KNOWLEDGE_MANAGE);
    expect(result).not.toBeNull();
    expect(result?.status).toBe(403);
  });

  it("returns 403 for SETTINGS_ORG when permissions array is empty", () => {
    const ctx = makeCtx([]);
    const result = requirePermission(ctx as never, PERMISSIONS.SETTINGS_ORG);
    expect(result?.status).toBe(403);
  });

  it("allows SETTINGS_ORG when permission is present", () => {
    const ctx = makeCtx([PERMISSIONS.SETTINGS_ORG]);
    const result = requirePermission(ctx as never, PERMISSIONS.SETTINGS_ORG);
    expect(result).toBeNull();
  });

  it("allows ROLES_MANAGE when permission is present", () => {
    const ctx = makeCtx([PERMISSIONS.ROLES_MANAGE]);
    const result = requirePermission(ctx as never, PERMISSIONS.ROLES_MANAGE);
    expect(result).toBeNull();
  });

  it("denies ROLES_MANAGE when only KNOWLEDGE_MANAGE is present", () => {
    const ctx = makeCtx([PERMISSIONS.KNOWLEDGE_MANAGE]);
    const result = requirePermission(ctx as never, PERMISSIONS.ROLES_MANAGE);
    expect(result?.status).toBe(403);
  });
});
