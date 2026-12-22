import { CreditCardIcon } from "@phosphor-icons/react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { type PatientPlan, useSubscribe } from "@/features/patient/api/subscription";
import { planPrice } from "@/features/patient/lib/subscription";
import { errorCode, getErrorMessage } from "@/lib/api";

/** Paystack's page in a tab of its own; in this one where the browser blocks a new tab. */
function openCheckout(url: string) {
  const tab = window.open(url, "_blank");
  if (tab) tab.opener = null;
  else window.location.assign(url);
}

/** Confirm the plan, then pay for it on Paystack. */
export function SubscribeDialog({ plan, onClose }: { plan: PatientPlan; onClose: () => void }) {
  const subscribe = useSubscribe();
  return (
    <ConfirmDialog
      tone="brand"
      icon={<CreditCardIcon />}
      title={`Choose ${plan.name}`}
      confirmLabel="Continue to payment"
      pending={subscribe.isPending}
      onClose={() => !subscribe.isPending && onClose()}
      onConfirm={() =>
        plan.code &&
        subscribe.mutate(plan.code, {
          onSuccess: ({ authorization_url }) => {
            onClose();
            openCheckout(authorization_url);
          },
        })
      }
    >
      <DialogDescription className="type-body-regular text-fg-body">
        {plan.name} is {planPrice(plan)}. You’ll pay on Paystack, and it renews every {plan.every}{" "}
        until you cancel.
      </DialogDescription>
      {subscribe.isError && (
        <p role="alert" className="mt-3 type-body-sm-regular text-error-700">
          {errorCode(subscribe.error) === "email_required"
            ? "You need a verified email address first. Add or verify it in the Account tab, then come back here."
            : getErrorMessage(subscribe.error)}
        </p>
      )}
    </ConfirmDialog>
  );
}
