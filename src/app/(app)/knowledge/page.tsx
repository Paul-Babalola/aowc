import Link from "next/link";
import { Plus } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { KnowledgeCard } from "@/components/knowledge/knowledge-card";
import { KnowledgeSearch } from "@/components/knowledge/knowledge-search";
import { KnowledgeClass } from "@prisma/client";

const CLASS_TABS = [
  { key: "all",       label: "All" },
  { key: "OFFICIAL",  label: "Official" },
  { key: "OBSERVED",  label: "Observed" },
  { key: "SUGGESTED", label: "Suggested" },
  { key: "OUTDATED",  label: "Outdated" },
];

const VALID_CLASSES = Object.values(KnowledgeClass);

function isValidClass(s: string): s is KnowledgeClass {
  return (VALID_CLASSES as string[]).includes(s);
}

interface PageProps {
  searchParams: Promise<{ q?: string; classification?: string }>;
}

export default async function KnowledgePage({ searchParams }: PageProps) {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");

  const sp = await searchParams;
  const q = sp.q ?? undefined;
  const rawClass = sp.classification && sp.classification !== "all" ? sp.classification : undefined;
  const classFilter = rawClass && isValidClass(rawClass) ? rawClass : undefined;
  const activeTab = sp.classification ?? "all";

  const { organizationId } = ctx.member;

  const items = await prisma.knowledgeItem.findMany({
    where: {
      organizationId,
      ...(classFilter ? { classification: classFilter } : {}),
      ...(q ? {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { tags: { has: q } },
        ],
      } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  // Fetch authors in a single lookup keyed by id
  const authorIds = [...new Set(items.map((i) => i.createdById))];
  const authors = await prisma.user.findMany({
    where: { id: { in: authorIds } },
    select: { id: true, name: true },
  });
  const authorMap = Object.fromEntries(authors.map((a) => [a.id, a.name]));

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div>
          <h1 className="page-title">Knowledge Base</h1>
          <p className="page-subtitle">{items.length} article{items.length !== 1 ? "s" : ""}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/knowledge/new">
            <Plus className="h-4 w-4 mr-1" />
            New Article
          </Link>
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <KnowledgeSearch defaultValue={q ?? ""} classFilter={activeTab} />
        <div className="tabs" style={{ marginBottom: 0, borderBottom: "none" }}>
          {CLASS_TABS.map((tab) => (
            <Link
              key={tab.key}
              href={`/knowledge?classification=${tab.key}${q ? `&q=${q}` : ""}`}
              className={`tab${activeTab === tab.key ? " active" : ""}`}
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
