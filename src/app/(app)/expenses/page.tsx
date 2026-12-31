import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { ExpensesClient } from "./expenses-client";

export default async function ExpensesPage() {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const { member } = ctx;
  const perms = (member.role.permissions as string[]) ?? [];
  const isManager = perms.includes("*") || perms.includes("MANAGE_MEMBERS");

  const expenses = await prisma.expenseRequest.findMany({
    where: {
      organizationId: member.organizationId,
      ...(isManager ? {} : { submittedById: ctx.user.id }),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { project: { select: { id: true, name: true } } },
  });

  return (
    <ExpensesClient
      initialExpenses={expenses.map((e) => ({
        ...e,
        amount: Number(e.amount),
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
        approvedAt: e.approvedAt?.toISOString() ?? null,
        rejectedAt: e.rejectedAt?.toISOString() ?? null,
      }))}
      isManager={isManager}
      userId={ctx.user.id}
    />
  );
}
