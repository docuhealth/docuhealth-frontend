import type { CurrentSubscription } from "@/features/patient/api/subscription";
import { formatNaira } from "@/features/patient/lib/lab-results";
import { errorCode } from "@/lib/api";
import { formatDay } from "@/lib/format";

/** "₦2,500 every month". */
export const planPrice = (plan: { price: number; every: string }) =>
  `${formatNaira(plan.price)} every ${plan.every}`;

const day = (at: string | null) => (at ? formatDay(new Date(at)) : null);

/** A subscription's tag and the line that says where it stands. */
export function subscriptionStatus(current: CurrentSubscription) {
  const next = day(current.nextPaymentAt);
  switch (current.status) {
    case "pending":
      return {
        tone: "info" as const,
        label: "Waiting for payment",
        line: "We’re waiting for Paystack to confirm your payment. Your plan starts once it’s confirmed.",
      };
    case "active":
      return {
        tone: "success" as const,
        label: "Active",
        line: next ? `Renews on ${next}.` : "Your plan is active.",
      };
    case "attention": {
      const grace = day(current.graceEndsAt);
      return {
        tone: "warning" as const,
        label: "Payment failed",
        line: `Your last renewal payment didn’t go through.${grace ? ` You keep access until ${grace}.` : ""} Check that your card works and has enough money.`,
      };
    }
    case "non_renewing":
      return {
        tone: "neutral" as const,
        label: "Cancelled",
        line: next
          ? `Your plan won’t renew. You keep access until ${next}.`
          : "Your plan won’t renew.",
      };
  }
}

/** The API refused because the patient has no plan. */
export const needsSubscription = (error: unknown) => errorCode(error) === "subscription_required";
