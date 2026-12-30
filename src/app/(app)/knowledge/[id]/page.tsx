import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Params { params: Promise<{ id: string }> }

function classVariant(c: string): "success" | "warning" | "danger" | "outline" {
  if (c === "OFFICIAL") return "success";
  if (c === "OBSERVED") return "outline";
  if (c === "SUGGESTED") return "warning";
  if (c === "OUTDATED" || c === "DISPUTED") return "danger";
  return "outline";
}

export default async function KnowledgeArticlePage({ params }: Params) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { id } = await params;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) redirect("/login");

  const item = await prisma.knowledgeItem.findFirst({
    where: { id, organizationId: member.organizationId },
  });
  if (!item) notFound();

  const [author, project] = await Promise.all([
    prisma.user.findUnique({ where: { id: item.createdById }, select: { name: true, email: true } }),
    item.sourceRef ? null : null,
  ]);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/knowledge"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div className="flex-1" />
        <Button asChild size="sm" variant="outline">
          <Link href={`/knowledge/${id}/edit`}>
            <Pencil className="h-4 w-4 mr-1" />
            Edit
          </Link>
        </Button>
      </div>

      <div className="rounded-xl p-6 space-y-4" style={{ backgroundColor: "var(--surface-card)", border: "1px solid var(--border)" }}>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>{item.title}</h1>
          <Badge variant={classVariant(item.classification)} className="shrink-0">
            {item.classification.charAt(0) + item.classification.slice(1).toLowerCase()}
          </Badge>
        </div>

        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-full text-xs"
                style={{ backgroundColor: "var(--surface-bg)", color: "var(--text-muted)" }}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-4 text-xs" style={{ color: "var(--text-muted)", borderTop: "1px solid var(--border)", paddingTop: "0.75rem" }}>
          {author && <span>By {author.name ?? author.email}</span>}
          <span>·</span>
          <span>Source: {item.sourceType.toLowerCase()}</span>
          <span>·</span>
          <span>Updated {new Date(item.updatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
        </div>

        <pre className="whitespace-pre-wrap text-sm leading-relaxed mt-2" style={{ color: "var(--text-primary)", fontFamily: "inherit" }}>
          {item.content}
        </pre>
      </div>
    </div>
  );
}
