import { XCircleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { CardSkeleton } from "@/components/dashboard/skeletons";
import { DialogDescription } from "@/components/ui/dialog";
import { currentSubscriptionQuery, useChangeRenewal } from "@/features/patient/api/subscription";
import { SubscriptionCard } from "@/features/patient/components/subscription-card";
import { SubscriptionPlans } from "@/features/patient/components/subscription-plans";
import { getErrorMessage } from "@/lib/api";
import { formatDay } from "@/lib/format";

/** How long to wait for Paystack to confirm a cancel or resume before giving up. */
const GIVE_UP_AFTER = 2 * 60_000;

/**
 * Subscription: the plan the signed-in patient is on, or the plans to choose from. A cancel or
 * resume shows only once Paystack confirms it, so the plan is read again until its status moves;
 * a payment being confirmed is waited for the same way.
 */
export function SettingsSubscriptionTab() {
  // The status when a cancel or resume was sent; null when nothing is waiting.
  const [changingFrom, setChangingFrom] = useState<string | null>(null);
  const { data, isPending, isError, refetch } = useQuery({
    ...currentSubscriptionQuery(),
    refetchInterval: ({ state }) => {
      if (changingFrom && state.data?.status === changingFrom) return 3000;
      return state.data?.status === "pending" ? 5000 : false;
    },
  });
  const change = useChangeRenewal();
  const [cancelling, setCancelling] = useState(false);
  const waiting = change.isPending || (!!changingFrom && data?.status === changingFrom);

  useEffect(() => {
    if (!changingFrom) return;
    const timer = setTimeout(() => {
      setChangingFrom(null);
      toast.info("Still waiting for Paystack. Check back in a few minutes.");
    }, GIVE_UP_AFTER);
    // It moved: stop waiting.
    if (data?.status !== changingFrom) clearTimeout(timer);
    return () => clearTimeout(timer);
  }, [changingFrom, data?.status]);

  const renew = (kind: "cancel" | "resume") =>
    change.mutate(kind, {
      onSuccess: () => {
        setChangingFrom(data?.status ?? null);
        setCancelling(false);
        void refetch();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  if (isPending) return <CardSkeleton lines={4} />;
  if (isError && data === undefined) {
    return (
      <p className="rounded-xl border bg-card px-5 py-10 text-center type-body-sm-regular text-fg-caption">
        We couldn’t load your subscription. Try again in a moment.
      </p>
    );
  }
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      {data ? (
        <SubscriptionCard
          current={data}
          waiting={waiting}
          onCancel={() => setCancelling(true)}
          onResume={() => renew("resume")}
        />
      ) : (
        <p className="type-body-sm-regular text-fg-body">You don’t have a plan yet.</p>
      )}
      {/* A payment that was never finished stays pending, so they can choose again. */}
      {(!data || data.status === "pending") && <SubscriptionPlans />}
      {cancelling && data && (
        <ConfirmDialog
          tone="danger"
          icon={<XCircleIcon />}
          title="Cancel your plan?"
          confirmLabel="Cancel plan"
          pending={change.isPending}
          onClose={() => !change.isPending && setCancelling(false)}
          onConfirm={() => renew("cancel")}
        >
          <DialogDescription className="type-body-regular text-fg-body">
            {data.plan.name} won’t renew.
            {data.nextPaymentAt &&
              ` You keep access until ${formatDay(new Date(data.nextPaymentAt))}, and can resume it before then.`}
          </DialogDescription>
        </ConfirmDialog>
      )}
    </div>
  );
}
