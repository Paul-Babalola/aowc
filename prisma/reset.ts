import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? "postgresql://paulbabalola@localhost:5432/aowp_dev",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  // Delete content in dependency order
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.accessRequest.deleteMany();
  await prisma.reportConfig.deleteMany();

  // Workflow content
  await prisma.workflowException.deleteMany();
  await prisma.workflowStepHistory.deleteMany();
  await prisma.workflowStepAssignment.deleteMany();
  await prisma.workflowInstanceAssignment.deleteMany();
  await prisma.workflowInstance.deleteMany();
  await prisma.workflowDefinition.deleteMany();

  // Proposals
  await prisma.proposalDocument.deleteMany();
  await prisma.proposalReview.deleteMany();
  await prisma.proposal.deleteMany();

  // Knowledge
  await prisma.knowledgeItem.deleteMany();

  // Projects and everything under them
  await prisma.comment.deleteMany();
  await prisma.timeEntry.deleteMany();
  await prisma.taskContributor.deleteMany();
  await prisma.taskDependency.deleteMany();
  await prisma.task.deleteMany();
  await prisma.blockerHistory.deleteMany();
  await prisma.blocker.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.budgetEntry.deleteMany();
  await prisma.projectChangeRequest.deleteMany();
  await prisma.projectDocument.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.projectObjective.deleteMany();
  await prisma.projectInitiative.deleteMany();
  await prisma.project.deleteMany();

  // Objectives & Initiatives
  await prisma.initiative.deleteMany();
  await prisma.objective.deleteMany();

  // Teams
  await prisma.team.deleteMany();

  // Invitations
  await prisma.invitation.deleteMany();

  console.log("✅ Reset complete — all content cleared.");
  console.log("   Auth, org, roles, and membership preserved.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
