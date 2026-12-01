import { createFileRoute } from "@tanstack/react-router";
import { RevokedPermissionsPage } from "@/features/patient/components/revoked-permissions-page";

export const Route = createFileRoute("/patient/sharing/revoked")({
  component: Page,
});

function Page() {
  return <RevokedPermissionsPage />;
}
