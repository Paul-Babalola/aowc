import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArticleForm } from "@/components/knowledge/article-form";

interface Params { params: Promise<{ id: string }> }

export default async function EditArticlePage({ params }: Params) {
  const user = await getSession();
  if (!user) redirect("/login");

  const { id } = await params;

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) redirect("/login");

  const [item, projects] = await Promise.all([
    prisma.knowledgeItem.findFirst({ where: { id, organizationId: member.organizationId } }),
    prisma.project.findMany({
      where: { organizationId: member.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  if (!item) notFound();

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/knowledge/${id}`}><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>Edit Article</h1>
      </div>
      <Card>
        <CardContent className="p-5">
          <ArticleForm
            projects={projects}
            mode="edit"
            initial={{
              id: item.id,
              title: item.title,
              content: item.content,
              tags: item.tags,
              classification: item.classification,
              sourceType: item.sourceType,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
