import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { ProposalCard } from "@/components/proposals/proposal-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProposalStatus } from "@prisma/client";

const TABS = [
  { key: "all",       label: "All" },
  { key: "SUBMITTED", label: "Open" },
  { key: "IN_REVIEW", label: "Under Review" },
  { key: "APPROVED",  label: "Approved" },
  { key: "REJECTED",  label: "Rejected" },
];

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

export default async function ProposalsPage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const activeTab = sp.status ?? "all";
  const statusFilter = activeTab !== "all" ? (activeTab as ProposalStatus) : undefined;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="p-8 text-[var(--text-muted)]">No organization found.</div>;

  const proposals = await prisma.proposal.findMany({
    where: {
      organizationId: member.organizationId,
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    include: {
      submittedBy: { select: { name: true, email: true } },
      _count: { select: { reviews: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Proposals</h1>
          <p className="text-sm text-[var(--text-muted)]">{proposals.length} proposal{proposals.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/proposals/new">
            <Plus className="h-4 w-4 mr-1" />
            New Proposal
          </Link>
        </Button>
      </div>

      <div className="flex gap-1 flex-wrap">
        {TABS.map((tab) => (
          <Link key={tab.key} href={`/proposals?status=${tab.key}`}>
            <Badge variant={activeTab === tab.key ? "default" : "outline"} className="cursor-pointer hover:opacity-80">
              {tab.label}
            </Badge>
          </Link>
        ))}
      </div>

      {proposals.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)] mb-1">No proposals found</p>
          <p className="text-sm text-[var(--text-muted)] mb-4">Create a proposal to start the review process</p>
          <Button asChild size="sm"><Link href="/proposals/new">New Proposal</Link></Button>
        </div>
      ) : (
        <div className="space-y-3">
          {proposals.map((p) => (
            <ProposalCard
              key={p.id}
              id={p.id}
              title={p.title}
              type={p.type}
              status={p.status}
              submittedBy={p.submittedBy}
              reviewCount={p._count.reviews}
              createdAt={p.createdAt}
            />
          ))}
        </div>
      )}
    </div>
  );
}
