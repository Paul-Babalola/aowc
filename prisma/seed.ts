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

  // Org membership — demo user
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

  // Org membership — Paul (admin user)
  const paulUser = await prisma.user.upsert({
    where: { email: "paulbabs2002@gmail.com" },
    update: {},
    create: { email: "paulbabs2002@gmail.com", name: "Paul Babalola", locale: "en" },
  });
  await prisma.organizationMember.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: paulUser.id } },
    update: {},
    create: {
      organizationId: org.id,
      userId: paulUser.id,
      roleId: ownerRole.id,
      departmentId: dept.id,
      positionTitle: "Admin",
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

  // Demo proposals
  const p1Existing = await prisma.proposal.findFirst({ where: { organizationId: org.id, title: "Adopt quarterly OKR reviews" } });
  if (!p1Existing) {
    const p1 = await prisma.proposal.create({
      data: {
        organizationId: org.id,
        submittedById: user.id,
        title: "Adopt quarterly OKR reviews",
        description: "Proposal to introduce quarterly OKR review ceremonies aligned with fiscal quarters. This will improve goal alignment across departments and provide a structured rhythm for strategy conversations.",
        type: "BOTTOM_UP",
        category: "Policy",
        status: "SUBMITTED",
      },
    });
    await prisma.proposalReview.create({
      data: { proposalId: p1.id, reviewerId: user.id, level: 0, action: "ACKNOWLEDGE", comment: "Noted — will circulate to dept heads." },
    });
  }

  const p2Existing = await prisma.proposal.findFirst({ where: { organizationId: org.id, title: "Remote-first equipment allowance" } });
  if (!p2Existing) {
    const p2 = await prisma.proposal.create({
      data: {
        organizationId: org.id,
        submittedById: user.id,
        title: "Remote-first equipment allowance",
        description: "Request for a £600/year equipment allowance for all remote employees to cover ergonomic desk setups, monitors, and peripherals. Expected to improve productivity and wellbeing.",
        type: "BOTTOM_UP",
        category: "Budget",
        status: "IN_REVIEW",
      },
    });
    await prisma.proposalReview.createMany({
      data: [
        { proposalId: p2.id, reviewerId: user.id, level: 0, action: "APPROVE", comment: "Strong ROI case, recommend approval." },
      ],
    });
  }

  // Demo knowledge articles
  const knowledgeItems = [
    {
      title: "Engineering Onboarding Guide",
      content: `Welcome to the Engineering team at Acme Corporation.\n\nThis guide covers your first 30 days.\n\n## Week 1\n- Set up your development environment\n- Review the architecture overview\n- Meet with your team lead\n\n## Week 2\n- Complete your first pull request\n- Shadow a production deployment\n- Read the incident response playbook\n\n## Week 3-4\n- Pick up your first independent task\n- Attend sprint planning and retrospective\n\nFor questions, reach out to #engineering-help on Slack.`,
      classification: "OFFICIAL" as const,
      sourceType: "DOCUMENT" as const,
      tags: ["onboarding", "engineering", "process"],
    },
    {
      title: "CI/CD Pipeline Overview",
      content: `Our CI/CD pipeline uses GitHub Actions for all build, test, and deploy workflows.\n\n## Branches\n- main: triggers production deploy\n- staging: triggers staging deploy\n- feature/*: runs tests only\n\n## Pipeline Steps\n1. Lint and type-check\n2. Unit tests\n3. Integration tests (runs against test DB)\n4. Build\n5. Deploy (on merge to main/staging)\n\n## Common Issues\n- If tests fail on CI but pass locally, check NODE_ENV differences\n- DB migration errors: run npx prisma db push on staging first\n\nSee .github/workflows/ for full configuration.`,
      classification: "OBSERVED" as const,
      sourceType: "CONFIGURATION" as const,
      tags: ["ci-cd", "engineering", "devops"],
    },
    {
      title: "Q1 Product Launch Lessons Learned",
      content: `Retrospective notes from the Q1 Product Launch project.\n\n## What Went Well\n- Cross-functional alignment improved with weekly syncs\n- Early beta feedback prevented 3 major UX issues\n- Zero downtime deployment\n\n## What Could Be Improved\n- Legal review took 2 weeks longer than estimated — buffer for this next time\n- Design handoff was incomplete; add a design-spec checklist to the launch template\n- Load testing was done too late in the cycle\n\n## Action Items\n- [ ] Add legal review buffer to project template\n- [ ] Create design handoff checklist\n- [ ] Schedule load testing at week 6 of any launch project`,
      classification: "SUGGESTED" as const,
      sourceType: "ACTIVITY" as const,
      tags: ["retrospective", "product", "launch", "process"],
    },
  ];

  for (const ki of knowledgeItems) {
    const existing = await prisma.knowledgeItem.findFirst({
      where: { organizationId: org.id, title: ki.title },
    });
    if (!existing) {
      await prisma.knowledgeItem.create({
        data: {
          organizationId: org.id,
          title: ki.title,
          content: ki.content,
          classification: ki.classification,
          sourceType: ki.sourceType,
          tags: ki.tags,
          createdById: user.id,
        },
      });
    }
  }

  // Demo notifications (mix of read/unread)
  const existingNotifications = await prisma.notification.count({ where: { recipientId: user.id } });
  if (existingNotifications === 0) {
    await prisma.notification.createMany({
      data: [
        {
          organizationId: org.id,
          recipientId: user.id,
          type: "TASK_ASSIGNED",
          title: "You have been assigned a task",
          body: "Review technical architecture — Platform Engineering",
          link: "/projects",
          isRead: false,
        },
        {
          organizationId: org.id,
          recipientId: user.id,
          type: "COMMENT",
          title: "New comment on your task",
          body: "Alex Rivera commented: 'Looks good, please update the docs too.'",
          link: "/projects",
          isRead: false,
        },
        {
          organizationId: org.id,
          recipientId: user.id,
          type: "MENTION",
          title: "You were mentioned in a proposal",
          body: "Four-day work week pilot — mentioned in the discussion thread.",
          link: "/proposals",
          isRead: false,
        },
        {
          organizationId: org.id,
          recipientId: user.id,
          type: "WORKFLOW_STEP",
          title: "Workflow step awaiting your approval",
          body: "Onboarding workflow v3 — Step 2: Manager sign-off",
          link: "/workflows",
          isRead: true,
        },
        {
          organizationId: org.id,
          recipientId: user.id,
          type: "SYSTEM",
          title: "Welcome to Acme Corporation",
          body: "Your account is set up and ready to use.",
          link: "/dashboard",
          isRead: true,
        },
      ],
    });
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

  console.log("✅ Seed complete");
  console.log(`   User:    demo@aowp.dev  (OTP: 123456)`);
  console.log(`   Org:     Acme Corporation (slug: acme-corp)`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
