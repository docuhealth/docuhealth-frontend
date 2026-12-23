import { createFileRoute } from "@tanstack/react-router";
import { LoginForm } from "@/features/auth/components/login-form";
import { redirectIfSignedIn } from "@/lib/auth-guards";

export const Route = createFileRoute("/support/_auth/login")({
  beforeLoad: () => redirectIfSignedIn("support"),
  component: SupportLoginPage,
});

function SupportLoginPage() {
  return (
    <>
      <title>Support log in · DocuHealth</title>
      <LoginForm audience="support" />
    </>
  );
}
