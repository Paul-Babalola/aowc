import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArticleForm } from "@/components/knowledge/article-form";

export default async function NewArticlePage() {
  const user = await getSession();
  if (!user) redirect("/login");

  const member = await prisma.organizationMember.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
    select: { organizationId: true },
  });
  if (!member) redirect("/login");

  const projects = await prisma.project.findMany({
    where: { organizationId: member.organizationId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/knowledge"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>New Article</h1>
      </div>
      <Card>
        <CardContent className="p-5">
          <ArticleForm projects={projects} mode="create" />
        </CardContent>
      </Card>
    </div>
  );
}
