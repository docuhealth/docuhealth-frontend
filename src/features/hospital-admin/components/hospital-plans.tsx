import { CheckIcon, CreditCardIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { DialogDescription } from "@/components/ui/dialog";
import { useSubscribe } from "@/features/hospital-admin/api/mutations";
import { subscriptionQuery } from "@/features/hospital-admin/api/queries";
import type { CurrentSubscription, SubscriptionPlan } from "@/features/hospital-admin/api/schemas";
import { getErrorMessage } from "@/lib/api";

const naira = (amount: number) => `₦${amount.toLocaleString("en-GB")}`;

/** Statuses during which the plan is still the hospital's. */
const liveStatuses = new Set(["active", "non_renewing", "attention"]);

const isCurrent = (plan: SubscriptionPlan, current: CurrentSubscription) =>
  !!current &&
  current.planName === plan.name &&
  current.per === plan.per &&
  liveStatuses.has(current.status);

/**
 * The plans a hospital can subscribe to, each paid for on Paystack. Hidden for now: see
 * `HOSPITAL_PLANS` in src/lib/coming-soon.ts.
 */
export function HospitalPlans() {
  const { data, isError } = useQuery(subscriptionQuery());
  const [choosing, setChoosing] = useState<SubscriptionPlan | null>(null);
  const current = data?.current ?? null;

  return (
    <>
      {isError ? (
        <p className="py-10 text-center type-caption text-fg-caption">
          We couldn’t load the plans. Try again in a moment.
        </p>
      ) : data?.plans.length === 0 ? (
        <p className="py-10 text-center type-caption text-fg-caption">
          There are no plans to choose from yet.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data?.plans.map((plan) => {
            const mine = isCurrent(plan, current);
            return (
              <li key={plan.id} className="flex flex-col gap-4 rounded-lg border p-5">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="type-heading-sm text-fg-heading">{plan.name}</h3>
                    {mine && <StatusPill tone="success">Current plan</StatusPill>}
                  </div>
                  <p className="type-h4">
                    {naira(plan.price)}
                    <span className="type-body-sm-regular text-fg-caption"> / {plan.per}</span>
                  </p>
                </div>
                {plan.description && (
                  <p className="type-body-sm-regular text-fg-body">{plan.description}</p>
                )}
                {plan.features.length > 0 && (
                  <ul className="flex flex-col gap-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 type-body-sm-regular">
                        <CheckIcon
                          weight="bold"
                          className="mt-0.5 size-4 shrink-0 text-success-500"
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  className="mt-auto h-11 type-heading-sm"
                  disabled={mine || !plan.code}
                  onClick={() => setChoosing(plan)}
                >
                  {mine ? "Current plan" : `Choose ${plan.name}`}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {choosing && <SubscribeDialog plan={choosing} onClose={() => setChoosing(null)} />}
    </>
  );
}

function SubscribeDialog({ plan, onClose }: { plan: SubscriptionPlan; onClose: () => void }) {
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
        subscribe.mutate(plan, {
          onSuccess: ({ authorization_url }) => {
            // Paystack's checkout, in a tab of its own so this page stays put.
            window.open(authorization_url, "_blank", "noopener");
            toast.success("Finish paying on Paystack. Your plan starts once it’s paid.");
            onClose();
          },
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    >
      <DialogDescription className="type-body-regular text-fg-body">
        Subscribe to {plan.name} for {naira(plan.price)} a {plan.per}? You’ll pay on Paystack, and
        the plan renews each {plan.per} until you cancel.
      </DialogDescription>
    </ConfirmDialog>
  );
}
