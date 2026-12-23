import { createFileRoute } from "@tanstack/react-router";
import { ActivateAccount } from "@/features/auth/components/activate-account";

export const Route = createFileRoute("/_auth/activate-account")({
  component: ActivateAccountPage,
});

function ActivateAccountPage() {
  return (
    <>
      <title>Activate your account · DocuHealth</title>
      <ActivateAccount />
    </>
  );
}
