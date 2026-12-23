import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Dependant } from "@/features/patient/api/family";
import { OwnLoginDialog } from "@/features/patient/components/own-login-dialog";
import type { OwnLogin } from "@/lib/own-login";

/** On a dependant's page once they're 13: starts the steps that give them their own login. */
export function OwnLoginCard({
  dependant,
  photoUrl,
  ownLogin,
}: {
  dependant: Dependant;
  photoUrl?: string | null;
  ownLogin: OwnLogin;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-label="Their own login"
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
    >
      <Button type="button" onClick={() => setOpen(true)} className="h-11 w-full type-heading-sm">
        {ownLogin.teen ? "Set up teen account" : "Set up their own account"}
      </Button>
      <p className="type-caption text-fg-caption">
        {ownLogin.guardianKeepsAccess
          ? "Eligible for their own teen login. You keep proxy access until 18."
          : "Old enough for their own login. Your access ends when they finish setting it up."}
      </p>
      <OwnLoginDialog
        open={open}
        onOpenChange={setOpen}
        dependant={dependant}
        photoUrl={photoUrl}
        ownLogin={ownLogin}
      />
    </section>
  );
}
