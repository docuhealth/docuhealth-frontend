import { createFileRoute } from "@tanstack/react-router";
import { PasswordReset } from "@/features/auth/components/password-reset";
import { redirectIfSignedIn } from "@/lib/auth-guards";

export const Route = createFileRoute("/support/_auth/forgot-password")({
  beforeLoad: () => redirectIfSignedIn("support"),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  return (
    <>
      <title>Forgot password · DocuHealth</title>
      <PasswordReset audience="support" />
    </>
  );
}
