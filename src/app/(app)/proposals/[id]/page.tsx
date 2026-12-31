import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ProposalReviewForm } from "@/components/proposals/proposal-review-form";
import { WithdrawButton } from "@/components/proposals/withdraw-button";
import { DelegateButton } from "@/components/proposals/delegate-button";
import { ProposalDocuments } from "@/components/proposals/proposal-documents";

interface PageProps {
  params: Promise<{ id: string }>;
}

function statusVariant(s: string): "default" | "success" | "warning" | "danger" | "muted" | "outline" {
  if (s === "APPROVED") return "success";
  if (s === "REJECTED") return "danger";
  if (s === "IN_REVIEW") return "warning";
  if (s === "SUBMITTED") return "info" as never;
  return "muted";
}

function actionVariant(a: string): "success" | "danger" | "warning" | "outline" {
  if (a === "APPROVE") return "success";
  if (a === "REJECT") return "danger";
  if (a === "REQUEST_CHANGES") return "warning";
  return "outline";
}

function actionLabel(a: string) {
  return a.replace("_", " ").charAt(0) + a.replace("_", " ").slice(1).toLowerCase();
}

export default async function ProposalDetailPage({ params }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { id } = await params;

  const proposal = await prisma.proposal.findUnique({
    where: { id },
    include: {
      submittedBy: { select: { id: true, name: true, email: true } },
      reviews: {
        include: { reviewer: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!proposal) notFound();

  const hasReviewed = proposal.reviews.some((r) => r.reviewerId === user.id);
  const isSubmitter = proposal.submittedById === user.id;
  const canClose = isSubmitter && (proposal.status === "SUBMITTED" || proposal.status === "IN_REVIEW");

  // Fetch org members for delegation
  const currentMember = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  const orgMembers = currentMember
    ? await prisma.organizationMember.findMany({
        where: { organizationId: currentMember.organizationId, status: "ACTIVE" },
        select: { id: true, user: { select: { name: true, email: true } } },
      })
    : [];
  const delegateMembers = orgMembers.map((m) => ({ id: m.id, name: m.user.name, email: m.user.email }));

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
        <Link href="/proposals" className="hover:text-[var(--text-primary)]">Proposals</Link>
        <span>/</span>
        <span className="text-[var(--text-primary)] line-clamp-1">{proposal.title}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">{proposal.title}</h1>
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>by {proposal.submittedBy.name ?? proposal.submittedBy.email}</span>
            <span>·</span>
            <span>{new Date(proposal.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline">{proposal.type === "BOTTOM_UP" ? "Bottom-Up" : "Top-Down"}</Badge>
          {proposal.category && <Badge variant="muted">{proposal.category}</Badge>}
          <Badge variant={statusVariant(proposal.status)}>
            {proposal.status.replace("_", " ").charAt(0) + proposal.status.replace("_", " ").slice(1).toLowerCase()}
          </Badge>
        </div>
      </div>

      {/* Description */}
      <Card>
        <CardContent className="p-5">
          <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">{proposal.description}</p>
        </CardContent>
      </Card>

      {/* Close proposal */}
      {canClose && <WithdrawButton proposalId={id} />}

      {/* Delegate review */}
      {!isSubmitter && proposal.status !== "APPROVED" && proposal.status !== "REJECTED" && proposal.status !== "WITHDRAWN" && (
        <DelegateButton proposalId={id} members={delegateMembers} />
      )}

      {/* Reviews */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Reviews ({proposal.reviews.length})
        </h2>

        {proposal.reviews.length === 0 && (
          <p className="text-sm text-[var(--text-muted)]">No reviews yet.</p>
        )}

        {proposal.reviews.map((r) => (
          <Card key={r.id}>
            <CardContent className="p-4 flex items-start gap-3">
              <div className="h-7 w-7 rounded-full bg-[var(--brand-primary)] flex items-center justify-center text-white text-xs font-semibold shrink-0">
                {(r.reviewer.name ?? r.reviewer.email).charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {r.reviewer.name ?? r.reviewer.email}
                  </span>
                  <Badge variant={actionVariant(r.action)} className="text-xs">{actionLabel(r.action)}</Badge>
                  <span className="text-xs text-[var(--text-muted)] ml-auto">
                    {new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </span>
                </div>
                {r.comment && <p className="text-sm text-[var(--text-muted)]">{r.comment}</p>}
              </div>
            </CardContent>
          </Card>
        ))}

        {!hasReviewed && proposal.status !== "APPROVED" && proposal.status !== "REJECTED" && proposal.status !== "WITHDRAWN" && (
          <ProposalReviewForm proposalId={id} />
        )}
      </div>

      {/* Documents */}
      <ProposalDocuments proposalId={id} currentUserId={user.id} />
    </div>
  );
}
