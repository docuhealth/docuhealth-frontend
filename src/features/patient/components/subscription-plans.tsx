import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { type PatientPlan, patientPlansQuery } from "@/features/patient/api/subscription";
import { PlanFeatures } from "@/features/patient/components/plan-features";
import { SubscribeDialog } from "@/features/patient/components/subscribe-dialog";
import { planPrice } from "@/features/patient/lib/subscription";

/** The plans a patient can choose, each opening the dialog that takes them to pay. */
export function SubscriptionPlans() {
  const { data: plans, isError } = useQuery(patientPlansQuery());
  const [choosing, setChoosing] = useState<PatientPlan | null>(null);

  if (!plans && !isError) return <ListSkeleton />;
  return (
    <section aria-label="Plans" className="flex flex-col gap-3">
      <h2 className="type-h5 text-fg-heading">Choose a plan</h2>
      {!plans?.length ? (
        <p className="rounded-xl border bg-card px-5 py-10 text-center type-body-sm-regular text-fg-caption">
          {isError
            ? "We couldn’t load the plans. Try again in a moment."
            : "There are no plans to choose from yet."}
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {plans.map((plan) => (
            <li key={plan.id} className="flex flex-col gap-4 rounded-xl border bg-card p-5">
              <div className="flex flex-col gap-1">
                <h3 className="type-heading-sm text-fg-heading">{plan.name}</h3>
                <p className="type-body-sm-medium text-fg-body">{planPrice(plan)}</p>
              </div>
              {plan.description && (
                <p className="type-body-sm-regular text-fg-body">{plan.description}</p>
              )}
              <PlanFeatures features={plan.features} />
              <Button
                type="button"
                disabled={!plan.code}
                onClick={() => setChoosing(plan)}
                className="mt-auto h-11 type-heading-sm"
              >
                Choose {plan.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {choosing && <SubscribeDialog plan={choosing} onClose={() => setChoosing(null)} />}
    </section>
  );
}
