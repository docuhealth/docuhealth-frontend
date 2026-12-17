import { ShieldWarningIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth-store";

/**
 * "Verify your phone number" (or email) on the patient's home, while the sign-in phone or email
 * hasn't been proven with a code: a phone carried over from old data starts unproven. Verifying
 * is the usual change in Settings, with the same number or address.
 */
export function VerifyContactBanner() {
  const user = useAuthStore((state) => state.session?.user);
  const phone = !!user?.phone && user.phoneVerified === false;
  const email = !!user?.email && user.emailVerified === false;
  if (!phone && !email) return null;
  const what = phone && email ? "phone number and email" : phone ? "phone number" : "email";

  return (
    <section
      aria-label={`Verify your ${what}`}
      className="flex flex-wrap items-center gap-4 rounded-xl border border-warning-500/40 bg-warning-100 p-4"
    >
      <span className="grid size-10 shrink-0 place-content-center rounded-md bg-card text-warning-700 [&_svg]:size-5">
        <ShieldWarningIcon aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 className="type-heading-sm text-fg-heading">Verify your {what}</h2>
        <p className="type-body-sm-regular text-fg-body">
          We’ll send you a code to prove it’s yours, so you can use it to log in and reset your
          password.
        </p>
      </div>
      <Button asChild className="max-sm:w-full">
        <Link to="/patient/settings">Verify now</Link>
      </Button>
    </section>
  );
}
