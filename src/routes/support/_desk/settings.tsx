import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { DhAdminSettings } from "@/features/dh-admin/components/dh-admin-settings";
import { ChangePasswordDialog } from "@/features/staff/components/account-dialogs";

export const Route = createFileRoute("/support/_desk/settings")({
  component: SettingsPage,
});

/** The account of whoever's on the desk: the same page as DocuHealth's admins'. */
function SettingsPage() {
  const [changingPassword, setChangingPassword] = useState(false);
  return (
    <>
      <title>Settings · Support desk · DocuHealth</title>
      <DhAdminSettings
        description="Your DocuHealth support account."
        onChangePassword={() => setChangingPassword(true)}
      />
      <ChangePasswordDialog open={changingPassword} onOpenChange={setChangingPassword} />
    </>
  );
}
