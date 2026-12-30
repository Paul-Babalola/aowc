import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? "postgresql://paulbabalola@localhost:5432/aowp_dev",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  // Demo user
  const user = await prisma.user.upsert({
    where: { email: "demo@aowp.dev" },
    update: {},
    create: {
      email: "demo@aowp.dev",
      name: "Alex Rivera",
      locale: "en",
    },
  });

  // Demo org
  const org = await prisma.organization.upsert({
    where: { slug: "acme-corp" },
    update: {},
    create: {
      name: "Acme Corporation",
      slug: "acme-corp",
      locale: "en",
      status: "ACTIVE",
    },
  });

  // Owner role
  const ownerRole = await prisma.orgRole.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Owner" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Owner",
      isSystem: true,
      permissions: ["*"],
    },
  });

  // Member role
  await prisma.orgRole.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Member" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Member",
      isSystem: true,
      permissions: ["read:project", "write:task"],
    },
  });

  // Engineering dept
  const dept = await prisma.department.upsert({
    where: { organizationId_code: { organizationId: org.id, code: "ENG" } },
    update: {},
    create: {
      organizationId: org.id,
      name: "Engineering",
      code: "ENG",
      scope: "GLOBAL",
    },
  });

  // Org membership
  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
    update: {},
    create: {
      organizationId: org.id,
      userId: user.id,
      roleId: ownerRole.id,
      departmentId: dept.id,
      positionTitle: "Platform Lead",
      status: "ACTIVE",
    },
  });

  // Demo membership record for use in project creation
  const membership = await prisma.organizationMember.findFirst({
    where: { organizationId: org.id, userId: user.id },
  });

  // Demo projects
  if (membership) {
    const projectData = [
      { name: "Platform Engineering", description: "Core infrastructure and developer tooling initiatives.", status: "ACTIVE" as const, health: "ON_TRACK" as const, progress: 68 },
      { name: "Product Launch Q1",    description: "GTM plan and go-live for the new product line.",        status: "ACTIVE" as const, health: "AT_RISK" as const,  progress: 42 },
      { name: "HR Operations Revamp", description: "Digitalise onboarding, offboarding, and reviews.",     status: "ACTIVE" as const, health: "ON_TRACK" as const, progress: 81 },
      { name: "Finance Review 2026",  description: "Annual budget audit and variance analysis.",            status: "PLANNING" as const, health: "OFF_TRACK" as const, progress: 15 },
    ];

    for (const pd of projectData) {
      const existing = await prisma.project.findFirst({
        where: { organizationId: org.id, name: pd.name },
      });
      if (!existing) {
        const proj = await prisma.project.create({
          data: {
            organizationId: org.id,
            name: pd.name,
            description: pd.description,
            status: pd.status,
            health: pd.health,
            progress: pd.progress,
            createdById: user.id,
            members: { create: { memberId: membership.id, role: "MANAGER" } },
          },
        });

        // A few seed tasks per project
        await prisma.task.createMany({
          data: [
            { projectId: proj.id, title: "Define scope and requirements",        status: "done",        priority: "HIGH",   createdById: user.id, ownerMemberId: membership.id },
            { projectId: proj.id, title: "Review technical architecture",        status: "in_progress", priority: "MEDIUM", createdById: user.id, ownerMemberId: membership.id },
            { projectId: proj.id, title: "Set up CI/CD pipeline",                status: "todo",        priority: "MEDIUM", createdById: user.id },
            { projectId: proj.id, title: "Stakeholder sign-off",                 status: "backlog",     priority: "HIGH",   createdById: user.id },
          ],
        });
      }
    }
  }

  // Active OTP token so the demo user can log in without real email
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await prisma.otpToken.deleteMany({ where: { userId: user.id } });
  await prisma.otpToken.create({
    data: {
      userId: user.id,
      token: "123456",
      expiresAt,
    },
  });

  // Pre-issued session for instant dashboard access
  const sessionExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.session.deleteMany({ where: { userId: user.id } });
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      token: "demo-session-token",
      expiresAt: sessionExpiry,
    },
  });

  console.log("✅ Seed complete");
  console.log(`   User:    demo@aowp.dev  (OTP: 123456)`);
  console.log(`   Org:     Acme Corporation (slug: acme-corp)`);
  console.log(`   Session: ${session.token}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
