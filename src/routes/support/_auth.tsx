import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AuthLayout } from "@/features/auth/components/auth-layout";

/** Auth pages of DocuHealth's support desk (support.<domain>). */
export const Route = createFileRoute("/support/_auth")({
  component: SupportAuthLayout,
});

function SupportAuthLayout() {
  return (
    <AuthLayout>
      <Outlet />
    </AuthLayout>
  );
}
