import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db/client", () => ({
  prisma: {
    otpToken: {
      count: vi.fn(),
      deleteMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    user: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/client";
import { issueOtp, verifyOtp } from "@/lib/auth/otp";

const mockPrisma = prisma as unknown as {
  otpToken: {
    count: ReturnType<typeof vi.fn>;
    deleteMany: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  user: {
    upsert: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
  };
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("issueOtp", () => {
  it("throws TOO_MANY_REQUESTS when rate limit exceeded", async () => {
    mockPrisma.otpToken.count.mockResolvedValue(5);
    await expect(issueOtp("user@example.com")).rejects.toThrow("TOO_MANY_REQUESTS");
  });

  it("issues an OTP for a new user", async () => {
    mockPrisma.otpToken.count.mockResolvedValue(0);
    mockPrisma.user.upsert.mockResolvedValue({ id: "user-1", email: "user@example.com" });
    mockPrisma.otpToken.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.otpToken.create.mockResolvedValue({});

    const token = await issueOtp("user@example.com");
    expect(token).toHaveLength(6);
    expect(mockPrisma.otpToken.create).toHaveBeenCalledOnce();
  });

  it("normalizes email to lowercase", async () => {
    mockPrisma.otpToken.count.mockResolvedValue(0);
    mockPrisma.user.upsert.mockResolvedValue({ id: "user-1", email: "user@example.com" });
    mockPrisma.otpToken.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.otpToken.create.mockResolvedValue({});

    await issueOtp("USER@EXAMPLE.COM");
    expect(mockPrisma.user.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: "user@example.com" } }),
    );
  });
});

describe("verifyOtp", () => {
  const mockToken = {
    id: "tok-1",
    userId: "user-1",
    token: "123456",
    failedAttempts: 0,
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
  };

  it("returns null when user not found", async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    const result = await verifyOtp("unknown@example.com", "123456");
    expect(result).toBeNull();
  });

  it("returns null when no active token exists", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: "user-1" });
    mockPrisma.otpToken.findFirst.mockResolvedValue(null);
    const result = await verifyOtp("user@example.com", "123456");
    expect(result).toBeNull();
  });

  it("throws TOO_MANY_ATTEMPTS when failedAttempts >= 5", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: "user-1" });
    mockPrisma.otpToken.findFirst.mockResolvedValue({ ...mockToken, failedAttempts: 5 });
    await expect(verifyOtp("user@example.com", "123456")).rejects.toThrow("TOO_MANY_ATTEMPTS");
  });

  it("increments failedAttempts on wrong token", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: "user-1" });
    mockPrisma.otpToken.findFirst.mockResolvedValue({ ...mockToken, token: "999999" });
    mockPrisma.otpToken.update.mockResolvedValue({});

    const result = await verifyOtp("user@example.com", "123456");
    expect(result).toBeNull();
    expect(mockPrisma.otpToken.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { failedAttempts: { increment: 1 } } }),
    );
  });

  it("returns userId on correct token", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: "user-1" });
    mockPrisma.otpToken.findFirst.mockResolvedValue(mockToken);
    mockPrisma.otpToken.update.mockResolvedValue({});

    const result = await verifyOtp("user@example.com", "123456");
    expect(result).toBe("user-1");
    expect(mockPrisma.otpToken.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { usedAt: expect.any(Date) } }),
    );
  });
});
