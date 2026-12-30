import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)] capitalize">Settings</h1>
        <p className="text-sm text-[var(--text-muted)]">This module is scaffolded and ready for implementation.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Settings module</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[var(--text-muted)]">Full functionality coming in the next implementation phase.</p>
        </CardContent>
      </Card>
    </div>
  );
}
