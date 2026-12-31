import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { AppShell } from "@/components/layout/app-shell";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { getTranslations } from "@/lib/i18n/index";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");

  const cookieStore = await cookies();
  const orgSlug = cookieStore.get("aowp_org")?.value;

  const membership = orgSlug
    ? await prisma.organizationMember.findFirst({
        where: { userId: user.id, status: "ACTIVE", organization: { slug: orgSlug } },
        include: {
          organization: { select: { name: true, slug: true } },
          role: { select: { name: true } },
        },
      })
    : await prisma.organizationMember.findFirst({
        where: { userId: user.id, status: "ACTIVE" },
        include: {
          organization: { select: { name: true, slug: true } },
          role: { select: { name: true } },
        },
        orderBy: { joinedAt: "asc" },
      });

  const unreadNotifications = await prisma.notification.count({
    where: { recipientId: user.id, isRead: false },
  });

  const translations = getTranslations(user.locale ?? "en");

  return (
    <LocaleProvider locale={user.locale ?? "en"} translations={translations}>
      <AppShell
        userName={user.name ?? undefined}
        userEmail={user.email}
        userAvatarUrl={user.avatarUrl}
        orgName={membership?.organization.name ?? "Organization"}
        orgSlug={membership?.organization.slug}
        userRole={membership?.role.name ?? undefined}
        locale={user.locale}
        unreadNotifications={unreadNotifications}
      >
        {children}
      </AppShell>
    </LocaleProvider>
  );
}
