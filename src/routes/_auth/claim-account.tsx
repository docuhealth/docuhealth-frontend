import { createFileRoute, redirect } from "@tanstack/react-router";
import { ClaimAccount } from "@/features/auth/components/claim-account";
import { lifeStageQuery } from "@/features/patient/api/pending-life-stage";
import { getPostLoginDestination, useAuthStore } from "@/stores/auth-store";

export const Route = createFileRoute("/_auth/claim-account")({
  // Only for someone signed in who turned 18 and hasn't claimed their account yet.
  beforeLoad: async ({ context }) => {
    const { session } = useAuthStore.getState();
    if (!session) throw redirect({ to: "/login" });
    const stage = await context.queryClient.ensureQueryData(lifeStageQuery());
    if (stage?.stage !== "claim") throw redirect({ to: getPostLoginDestination(session) });
  },
  component: ClaimAccountPage,
});

function ClaimAccountPage() {
  return (
    <>
      <title>Claim your account · DocuHealth</title>
      <ClaimAccount />
    </>
  );
}
