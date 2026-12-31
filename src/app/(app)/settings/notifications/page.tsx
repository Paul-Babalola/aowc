import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { NotificationPrefsForm } from "@/components/settings/notification-prefs-form";

export default async function NotificationPrefsPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Notification Preferences</h2>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Choose how you receive notifications for each event type. Critical security notifications cannot be disabled.
        </p>
      </div>
      <NotificationPrefsForm />
    </div>
  );
}
