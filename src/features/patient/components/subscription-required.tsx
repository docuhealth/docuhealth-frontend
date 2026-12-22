import { CrownSimpleIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PatientEmpty } from "@/features/patient/components/patient-empty";

/** In place of vital signs when the account has no plan (403 `subscription_required`). */
export function SubscriptionRequired() {
  return (
    <div className="flex flex-col items-center pb-16">
      <PatientEmpty
        icon={<CrownSimpleIcon />}
        title="Subscribe to see vital signs"
        description="You don’t have an active plan. Choose one to see blood pressure, pulse, weight and other readings."
      />
      <Button className="-mt-8 h-11 px-6 type-heading-sm" asChild>
        <Link to="/patient/settings" search={{ tab: "subscription" }}>
          See plans
        </Link>
      </Button>
    </div>
  );
}
