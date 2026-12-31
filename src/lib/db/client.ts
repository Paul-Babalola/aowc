import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient;
  prismaVersion: string;
};

// Bust the singleton when prisma generate produces a new client version.
// The package.json version changes on each generate via the embedded schema hash.
const generatedVersion =
  (require("@prisma/client/package.json") as { version: string }).version +
  "_" +
  process.env.NODE_ENV;

const isSameVersion = globalForPrisma.prismaVersion === generatedVersion;

export const prisma =
  isSameVersion && globalForPrisma.prisma
    ? globalForPrisma.prisma
    : createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaVersion = generatedVersion;
}
