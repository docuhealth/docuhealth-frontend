import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { FormDialog } from "@/components/dashboard/form-dialog";
import type { Dependant } from "@/features/patient/api/family";
import { FamilyDoneStep } from "@/features/patient/components/family-done-step";
import { OwnLoginContactStep } from "@/features/patient/components/own-login-contact-step";
import { OwnLoginIntroStep } from "@/features/patient/components/own-login-intro-step";
import { ShareCopyButton } from "@/features/patient/components/share-copy-button";
import { ACTIVATE_PATH, type OwnLogin } from "@/lib/own-login";
import { absoluteUrl } from "@/lib/sections";

/**
 * A guardian gives a dependant their own login: what changes, the dependant's own phone or email,
 * then "Invite sent!" with where they enter the code.
 */
export function OwnLoginDialog({
  open,
  onOpenChange,
  ...props
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dependant: Dependant;
  photoUrl?: string | null;
  ownLogin: OwnLogin;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Remounts on each open, so it starts fresh. */}
      {open && <OwnLoginSteps {...props} />}
    </FormDialog>
  );
}

function OwnLoginSteps({
  dependant,
  photoUrl,
  ownLogin,
}: {
  dependant: Dependant;
  photoUrl?: string | null;
  ownLogin: OwnLogin;
}) {
  const [step, setStep] = useState<"intro" | "contact">("intro");
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    const link = absoluteUrl(ACTIVATE_PATH);
    return (
      <FamilyDoneStep
        title="Invite sent!"
        description={`We sent a 6-digit code to ${sentTo}. ${dependant.firstName} enters it on the page below to finish their account. The code lasts 10 minutes.`}
      >
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-surface px-4 py-3">
          <p className="min-w-0 type-body-sm-medium break-all text-fg-heading">{link}</p>
          <ShareCopyButton
            text={link}
            label="Copy"
            copiedMessage="Link copied"
            icon={LinkSimpleIcon}
          />
        </div>
      </FamilyDoneStep>
    );
  }
  if (step === "contact") {
    return (
      <OwnLoginContactStep
        dependant={dependant}
        onBack={() => setStep("intro")}
        onSent={setSentTo}
      />
    );
  }
  return (
    <OwnLoginIntroStep
      dependant={dependant}
      photoUrl={photoUrl}
      ownLogin={ownLogin}
      onContinue={() => setStep("contact")}
    />
  );
}
