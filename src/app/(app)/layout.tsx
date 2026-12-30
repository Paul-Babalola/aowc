import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");

  const unreadNotifications = await prisma.notification.count({
    where: { recipientId: user.id, isRead: false },
  });

  return (
    <AppShell
      userName={user.name ?? undefined}
      userEmail={user.email}
      userAvatarUrl={user.avatarUrl}
      orgName="My Organization"
      unreadNotifications={unreadNotifications}
    >
      {children}
    </AppShell>
  );
}
