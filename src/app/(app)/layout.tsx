import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");

  return (
    <AppShell
      userName={user.name ?? undefined}
      userEmail={user.email}
      userAvatarUrl={user.avatarUrl}
      orgName="My Organization"
    >
      {children}
    </AppShell>
  );
}
