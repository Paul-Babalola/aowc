import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

vi.mock("@/lib/db/client", () => ({
  prisma: {
    session: { findUnique: vi.fn(), update: vi.fn().mockResolvedValue(undefined) },
    organizationMember: { findFirst: vi.fn() },
  },
}));

import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import { requireOrg, isNextResponse } from "@/lib/auth/require-org";

const mockCookies = cookies as unknown as ReturnType<typeof vi.fn>;
const mockPrisma = prisma as unknown as {
  session: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  organizationMember: { findFirst: ReturnType<typeof vi.fn> };
};

function makeCookieStore(values: Record<string, string>) {
  return { get: (k: string) => (values[k] ? { value: values[k] } : undefined) };
}

beforeEach(() => vi.clearAllMocks());

describe("requireOrg", () => {
  it("returns 401 when session cookie is missing", async () => {
    mockCookies.mockResolvedValue(makeCookieStore({}));
    const result = await requireOrg();
    expect(isNextResponse(result)).toBe(true);
  });

  it("returns 401 when session token not found in DB", async () => {
    mockCookies.mockResolvedValue(makeCookieStore({ aowp_session: "bad-token" }));
    mockPrisma.session.findUnique.mockResolvedValue(null);
    const result = await requireOrg();
    expect(isNextResponse(result)).toBe(true);
  });

  it("returns 401 when session is expired", async () => {
    mockCookies.mockResolvedValue(makeCookieStore({ aowp_session: "tok" }));
    mockPrisma.session.findUnique.mockResolvedValue({
      id: "s1", token: "tok", userId: "u1",
      expiresAt: new Date(Date.now() - 1000),
    });
    const result = await requireOrg();
    expect(isNextResponse(result)).toBe(true);
  });

  it("returns 403 when user has no active membership", async () => {
    mockCookies.mockResolvedValue(makeCookieStore({ aowp_session: "tok" }));
    mockPrisma.session.findUnique.mockResolvedValue({
      id: "s1", token: "tok", userId: "u1",
      expiresAt: new Date(Date.now() + 100_000),
    });
    mockPrisma.organizationMember.findFirst.mockResolvedValue(null);
    const result = await requireOrg();
    expect(isNextResponse(result)).toBe(true);
  });

  it("returns OrgContext with correct fields on valid session + membership", async () => {
    mockCookies.mockResolvedValue(makeCookieStore({ aowp_session: "tok", aowp_org: "my-org" }));
    mockPrisma.session.findUnique.mockResolvedValue({
      id: "s1", token: "tok", userId: "u1",
      expiresAt: new Date(Date.now() + 100_000),
    });
    mockPrisma.organizationMember.findFirst.mockResolvedValue({
      id: "m1", organizationId: "org1", userId: "u1", roleId: "r1",
      role: { permissions: ["READ", "WRITE"] },
    });
    const result = await requireOrg();
    expect(isNextResponse(result)).toBe(false);
    if (!isNextResponse(result)) {
      expect(result.userId).toBe("u1");
      expect(result.organizationId).toBe("org1");
      expect(result.memberId).toBe("m1");
      expect(result.permissions).toEqual(["READ", "WRITE"]);
    }
  });
});

describe("isNextResponse", () => {
  it("returns false for plain objects", () => {
    expect(isNextResponse({ userId: "x" })).toBe(false);
  });
});
