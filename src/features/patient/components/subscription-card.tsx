import { Button } from "@/components/ui/button";
import type { CurrentSubscription } from "@/features/patient/api/subscription";
import { PlanFeatures } from "@/features/patient/components/plan-features";
import { Tag } from "@/features/patient/components/tag";
import { planPrice, subscriptionStatus } from "@/features/patient/lib/subscription";

/** The plan the patient is on: its price, where it stands, and Cancel or Resume. */
export function SubscriptionCard({
  current,
  waiting,
  onCancel,
  onResume,
}: {
  current: CurrentSubscription;
  /** A cancel or resume was sent and Paystack hasn't confirmed it. */
  waiting: boolean;
  onCancel: () => void;
  onResume: () => void;
}) {
  const status = subscriptionStatus(current);
  return (
    <section aria-label="Your plan" className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="type-h5 text-fg-heading">{current.plan.name}</h2>
          <Tag tone={status.tone}>{status.label}</Tag>
        </div>
        <p className="type-body-sm-regular text-fg-body">{planPrice(current.plan)}</p>
      </div>
      <output className="type-body-sm-regular text-fg-body">
        {waiting ? "Updating your plan. This can take a minute." : status.line}
      </output>
      <PlanFeatures features={current.plan.features} />
      {current.canCancel && (
        <Button
          type="button"
          variant="outline"
          loading={waiting}
          onClick={onCancel}
          className="h-11 self-start border-error-500 px-5 type-heading-sm text-error-500 hover:bg-error-100 hover:text-error-700"
        >
          Cancel plan
        </Button>
      )}
      {current.canResume && (
        <Button
          type="button"
          loading={waiting}
          onClick={onResume}
          className="h-11 self-start px-5 type-heading-sm"
        >
          Resume plan
        </Button>
      )}
    </section>
  );
}
