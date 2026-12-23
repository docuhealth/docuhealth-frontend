import { createFileRoute, Link, Outlet, redirect, useMatch } from "@tanstack/react-router";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { getPostLoginDestination, useAuthStore } from "@/stores/auth-store";

export const Route = createFileRoute("/_auth")({
  // Signed-in users have no business on the auth pages, unless they are completing a gate step.
  beforeLoad: ({ location }) => {
    const { session } = useAuthStore.getState();
    if (!session) return;
    if (session.nextStep === "nin_not_verified" && location.pathname === "/verify-nin") {
      return;
    }
    // Turning 18: a signed-in patient takes over their account (its own route checks they may).
    if (location.pathname === "/claim-account") return;
    throw redirect({ to: getPostLoginDestination(session) });
  },
  component: AuthLayoutRoute,
});

function AuthLayoutRoute() {
  const signingUp = useMatch({
    from: "/_auth/register",
    shouldThrow: false,
    select: (match) => match.search.type === "individual",
  });
  const loggingIn = useMatch({ from: "/_auth/login", shouldThrow: false });
  // The first sign-up step, before anyone has said they're a patient, is for providers too.
  const choosingType = useMatch({
    from: "/_auth/register",
    shouldThrow: false,
    select: (match) => !match.search.type,
  });

  return (
    <AuthLayout
      brand={choosingType ? undefined : "My DocuHealth"}
      headerAction={
        (signingUp || loggingIn) && (
          <p className="type-body-sm-tight text-fg-body">
            Are you a HealthCare Provider?{" "}
            <Link
              to={signingUp ? "/hospital/register" : "/hospital/login"}
              className="type-link-sm text-primary underline underline-offset-2"
            >
              Switch
            </Link>
          </p>
        )
      }
    >
      <Outlet />
    </AuthLayout>
  );
}
