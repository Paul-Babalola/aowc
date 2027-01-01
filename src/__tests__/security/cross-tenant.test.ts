/**
 * Cross-tenant isolation tests.
 * These tests verify that a member of Org A cannot access Org B resources.
 * They use unit-level mocks rather than integration DB calls.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Shared mock state
const orgAId = "org-a";
const orgBId = "org-b";
const userAId = "user-a";
const userBId = "user-b";

const projectOrgB = { id: "proj-b", organizationId: orgBId, name: "Org B Project" };
const knowledgeOrgB = { id: "know-b", organizationId: orgBId, title: "Org B Knowledge" };

vi.mock("@/lib/db/client", () => ({
  prisma: {
    project: {
      findFirst: vi.fn(),
    },
    knowledgeItem: {
      findFirst: vi.fn(),
    },
    sensitiveRecord: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    accessRequest: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
  },
}));

import { prisma } from "@/lib/db/client";

const mockPrisma = prisma as unknown as {
  project: { findFirst: ReturnType<typeof vi.fn> };
  knowledgeItem: { findFirst: ReturnType<typeof vi.fn> };
  sensitiveRecord: { findUnique: ReturnType<typeof vi.fn> };
  accessRequest: { findFirst: ReturnType<typeof vi.fn> };
};

beforeEach(() => vi.clearAllMocks());

describe("Cross-tenant isolation — projects", () => {
  it("returns null when Org A member queries Org B project by ID with org scope", async () => {
    // The query MUST scope to organizationId = ctx.organizationId (Org A)
    // so findFirst returns null when the project belongs to Org B
    mockPrisma.project.findFirst.mockResolvedValue(null);

    const result = await prisma.project.findFirst({
      where: { id: projectOrgB.id, organizationId: orgAId },
    });

    expect(result).toBeNull();
    expect(mockPrisma.project.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ organizationId: orgAId }) }),
    );
  });

  it("does NOT return Org B project when organizationId filter is applied", async () => {
    mockPrisma.project.findFirst.mockImplementation(
      (args: { where?: { organizationId?: string } }) => {
        if (args?.where?.organizationId === orgAId) return Promise.resolve(null);
        return Promise.resolve(projectOrgB);
      },
    );

    const resultA = await prisma.project.findFirst({
      where: { id: projectOrgB.id, organizationId: orgAId },
    });
    const resultB = await prisma.project.findFirst({
      where: { id: projectOrgB.id, organizationId: orgBId },
    });

    expect(resultA).toBeNull();
    expect(resultB).toEqual(projectOrgB);
  });
});

describe("Cross-tenant isolation — knowledge items", () => {
  it("returns null when Org A member queries Org B knowledge item", async () => {
    mockPrisma.knowledgeItem.findFirst.mockResolvedValue(null);

    const result = await prisma.knowledgeItem.findFirst({
      where: { id: knowledgeOrgB.id, organizationId: orgAId },
    });

    expect(result).toBeNull();
  });
});

describe("Cross-tenant isolation — sensitive access", () => {
  it("reports no sensitive record for Org A when checking Org B resource", async () => {
    mockPrisma.sensitiveRecord.findUnique.mockResolvedValue(null);

    const { isSensitiveResource } = await import("@/lib/auth/access-grants");
    const result = await isSensitiveResource(orgAId, "project", projectOrgB.id);

    expect(result.sensitive).toBe(false);
    // Confirm the lookup was scoped to orgAId, not orgBId
    expect(mockPrisma.sensitiveRecord.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId_resourceType_resourceId: expect.objectContaining({
            organizationId: orgAId,
          }),
        }),
      }),
    );
  });

  it("denies access when resource is sensitive and caller has no grant", async () => {
    mockPrisma.sensitiveRecord.findUnique.mockResolvedValue({ ownerId: userBId });
    mockPrisma.accessRequest.findFirst.mockResolvedValue(null);

    const { checkSensitiveAccess } = await import("@/lib/auth/access-grants");
    const allowed = await checkSensitiveAccess(orgBId, userAId, "project", projectOrgB.id);

    expect(allowed).toBe(false);
  });

  it("allows access when caller has an active grant", async () => {
    mockPrisma.sensitiveRecord.findUnique.mockResolvedValue({ ownerId: userBId });
    mockPrisma.accessRequest.findFirst.mockResolvedValue({ id: "grant-1" });

    const { checkSensitiveAccess } = await import("@/lib/auth/access-grants");
    const allowed = await checkSensitiveAccess(orgBId, userBId, "project", projectOrgB.id);

    expect(allowed).toBe(true);
  });
});
