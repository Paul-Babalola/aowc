import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { KnowledgeCard } from "@/components/knowledge/knowledge-card";
import { KnowledgeSearch } from "@/components/knowledge/knowledge-search";

interface PageProps {
  searchParams: Promise<{ q?: string; classification?: string }>;
}

export default async function KnowledgePage({ searchParams }: PageProps) {
  const user = await getSession();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const q = sp.q ?? undefined;
  const classFilter = sp.classification && sp.classification !== "all" ? sp.classification : undefined;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) return <div className="p-8" style={{ color: "var(--text-muted)" }}>No organization found.</div>;

  const items = await prisma.knowledgeItem.findMany({
    where: {
      organizationId: member.organizationId,
      ...(classFilter ? { classification: classFilter as never } : {}),
      ...(q ? {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { tags: { has: q } },
        ],
      } : {}),
    },
    orderBy: { updatedAt: "desc" },
  });

  const authorIds = [...new Set(items.map((i) => i.createdById))];
  const authors = await prisma.user.findMany({
    where: { id: { in: authorIds } },
    select: { id: true, name: true },
  });
  const authorMap = Object.fromEntries(authors.map((a) => [a.id, a.name]));

  const CLASS_TABS = [
    { key: "all", label: "All" },
    { key: "OFFICIAL", label: "Official" },
    { key: "OBSERVED", label: "Observed" },
    { key: "SUGGESTED", label: "Suggested" },
    { key: "OUTDATED", label: "Outdated" },
  ];
  const activeTab = sp.classification ?? "all";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>Knowledge Base</h1>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>{items.length} article{items.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/knowledge/new">
            <Plus className="h-4 w-4 mr-1" />
            New Article
          </Link>
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <KnowledgeSearch defaultValue={q ?? ""} classFilter={activeTab} />
        <div className="flex gap-1 overflow-x-auto">
          {CLASS_TABS.map((tab) => (
            <Link
              key={tab.key}
              href={`/knowledge?classification=${tab.key}${q ? `&q=${q}` : ""}`}
              className="shrink-0 px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
              style={
                activeTab === tab.key
                  ? { backgroundColor: "var(--brand-primary)", color: "#fff" }
                  : { backgroundColor: "var(--surface-bg)", color: "var(--text-muted)" }
              }
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>No articles found.</p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/knowledge/new">Create First Article</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <KnowledgeCard
              key={item.id}
              id={item.id}
              title={item.title}
              tags={item.tags}
              classification={item.classification}
              sourceType={item.sourceType}
              authorName={authorMap[item.createdById] ?? null}
              updatedAt={item.updatedAt}
            />
          ))}
        </div>
      )}
    </div>
  );
}
