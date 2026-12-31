import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { ProposalCard } from "@/components/proposals/proposal-card";
import { Button } from "@/components/ui/button";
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
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const sp = await searchParams;
  const activeTab = sp.status ?? "all";
  const statusFilter = activeTab !== "all" ? (activeTab as ProposalStatus) : undefined;

  const { organizationId } = ctx.member;

  const proposals = await prisma.proposal.findMany({
    where: {
      organizationId,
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
      <div className="page-header">
        <div>
          <h1 className="page-title">Proposals</h1>
          <p className="page-subtitle">{proposals.length} proposal{proposals.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/proposals/new">
            <Plus className="h-4 w-4 mr-1" />
            New Proposal
          </Link>
        </Button>
      </div>

      <div className="tabs">
        {TABS.map((tab) => (
          <Link
            key={tab.key}
            href={`/proposals?status=${tab.key}`}
            className={`tab${activeTab === tab.key ? " active" : ""}`}
          >
            {tab.label}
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
