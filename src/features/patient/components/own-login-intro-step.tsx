import { CaretRightIcon, UserIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import type { Dependant } from "@/features/patient/api/family";
import { StageChangeStep } from "@/features/patient/components/stage-change-step";
import type { OwnLogin } from "@/lib/own-login";

/** "Upgrade account": who it's for and what changes, before anything is sent. */
export function OwnLoginIntroStep({
  dependant,
  photoUrl,
  ownLogin,
  onContinue,
}: {
  dependant: Dependant;
  photoUrl?: string | null;
  ownLogin: OwnLogin;
  onContinue: () => void;
}) {
  return (
    <StageChangeStep
      icon={UserIcon}
      tone="brand"
      title="Upgrade account"
      description="They’re now old enough for their own secure login. Their medical record stays exactly the same."
      person={{ ...dependant, photoUrl }}
      change={ownLogin.change}
      listTitle="What changes"
      points={[
        {
          topic: "login",
          title: "Their own login",
          detail: "They get their own sign-in details and app access.",
        },
        ownLogin.guardianKeepsAccess
          ? {
              topic: "access",
              title: "Shared access",
              detail: "Access stays until 18. Some health info stays private.",
            }
          : {
              topic: "access",
              title: "Your access ends",
              detail:
                "Once they finish, you can’t see their record. They can add you as a proxy to let you back in.",
            },
        {
          topic: "records",
          title: "Nothing is lost",
          detail: "Records, vaccines and history stay fully intact.",
        },
      ]}
    >
      <Button type="button" onClick={onContinue} className="h-11 px-5 type-heading-sm">
        Continue
        <CaretRightIcon data-icon="inline-end" />
      </Button>
    </StageChangeStep>
  );
}
