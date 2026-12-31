import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: { organizationMember: { findFirst: vi.fn() } },
}));

import { isCurrentReviewer } from "@/lib/proposals/routing";

// buildBottomUpRoute calls prisma so we test the pure isCurrentReviewer helper
describe("isCurrentReviewer", () => {
  const route = [
    { level: 0, memberId: "m1", userId: "u1", name: "Alice", email: "alice@co.com" },
    { level: 1, memberId: "m2", userId: "u2", name: "Bob",   email: "bob@co.com" },
    { level: 2, memberId: "m3", userId: "u3", name: "Carol", email: "carol@co.com" },
  ];

  it("returns true for the correct reviewer at level 0", () => {
    expect(isCurrentReviewer(route, 0, "m1")).toBe(true);
  });

  it("returns false for wrong reviewer at level 0", () => {
    expect(isCurrentReviewer(route, 0, "m2")).toBe(false);
  });

  it("returns true for reviewer at level 1", () => {
    expect(isCurrentReviewer(route, 1, "m2")).toBe(true);
  });

  it("returns false for reviewer at wrong level", () => {
    expect(isCurrentReviewer(route, 2, "m1")).toBe(false);
  });

  it("returns true when route is empty (open review)", () => {
    expect(isCurrentReviewer([], 0, "anyone")).toBe(true);
  });

  it("returns true when route is null (open review)", () => {
    expect(isCurrentReviewer(null, 0, "anyone")).toBe(true);
  });

  it("returns true for last level reviewer", () => {
    expect(isCurrentReviewer(route, 2, "m3")).toBe(true);
  });
});
