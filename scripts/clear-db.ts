import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Disable triggers, truncate all public tables, re-enable
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE
      r RECORD;
    BEGIN
      -- Disable all foreign key constraints
      SET session_replication_role = replica;
      FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'TRUNCATE TABLE public.' || quote_ident(r.tablename) || ' CASCADE';
      END LOOP;
      SET session_replication_role = DEFAULT;
    END $$;
  `);
  console.log("✅ All data cleared");
}

main().catch(console.error).finally(() => prisma.$disconnect());
