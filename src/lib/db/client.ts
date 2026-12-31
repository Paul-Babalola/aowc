import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }
  // max:1 prevents pool exhaustion in serverless — each function gets one connection
  const adapter = new PrismaPg({ connectionString, max: 1 });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient;
  prismaVersion: string;
};

const generatedVersion = process.env.NODE_ENV;

const isSameVersion = globalForPrisma.prismaVersion === generatedVersion;

export const prisma =
  isSameVersion && globalForPrisma.prisma
    ? globalForPrisma.prisma
    : createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaVersion = generatedVersion;
}
