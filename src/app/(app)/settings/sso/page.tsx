import { redirect } from "next/navigation";
import { getSessionWithMember } from "@/lib/auth/session";
import { SSOConfigForm } from "@/components/settings/sso-config-form";

export default async function SSOPage() {
  const ctx = await getSessionWithMember();
  if (!ctx) redirect("/login");
  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Single Sign-On</h1>
          <p className="page-subtitle">Configure Google or Microsoft SSO for your organization</p>
        </div>
      </div>
      <SSOConfigForm orgSlug={ctx.member.organization.slug} />
    </div>
  );
}
