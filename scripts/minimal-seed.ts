import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const org = await prisma.organization.create({
    data: { name: "Acme Corporation", slug: "acme-corp", locale: "en", status: "ACTIVE" },
  });

  const ownerRole = await prisma.orgRole.create({
    data: { organizationId: org.id, name: "Owner", isSystem: true, permissions: ["*"] },
  });

  await prisma.orgRole.create({
    data: { organizationId: org.id, name: "Member", isSystem: true, permissions: ["read:project", "write:task"] },
  });

  const paul = await prisma.user.create({
    data: { email: "paulbabs2002@gmail.com", name: "Paul Babalola", locale: "en" },
  });

  await prisma.organizationMember.create({
    data: { organizationId: org.id, userId: paul.id, roleId: ownerRole.id, positionTitle: "Admin", status: "ACTIVE" },
  });

  console.log("✅ Minimal seed complete — org: acme-corp, user: paulbabs2002@gmail.com");
}

main().catch(console.error).finally(() => prisma.$disconnect());
