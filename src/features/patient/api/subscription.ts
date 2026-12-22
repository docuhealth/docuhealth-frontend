import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "@/lib/api";
import { optionalText, text } from "@/lib/staff-profile";

// The signed-in patient's own DocuHealth plan (22 Dec handoff), paid on Paystack. It's never about
// someone they act for: the API ignores `X-Acting-For` here. Subscribing, cancelling and resuming
// change the status only once Paystack confirms, so the page reads it again until it moves.

const intervals: Record<string, string> = {
  daily: "day",
  weekly: "week",
  monthly: "month",
  quarterly: "3 months",
  biannually: "6 months",
  annually: "year",
};
const interval = z.string().transform((value) => intervals[value] ?? value);

/** `CurrentSubscription`. */
const currentSchema = z
  .object({
    status: z.enum(["pending", "active", "attention", "non_renewing"]),
    plan: z.object({
      name: text,
      interval,
      price: z.number(),
      features: z.array(z.string()).catch([]),
    }),
    start_date: z.string().nullish(),
    next_payment_date: z.string().nullish(),
    grace_period_ends_at: z.string().nullish(),
    can_cancel: z.boolean(),
    can_resume: z.boolean(),
  })
  .transform((current) => ({
    status: current.status,
    plan: {
      name: current.plan.name,
      /** "month": the plan renews every one of these. */
      every: current.plan.interval,
      /** Naira. */
      price: current.plan.price,
      features: current.plan.features,
    },
    startedAt: current.start_date ?? null,
    nextPaymentAt: current.next_payment_date ?? null,
    /** A renewal failed: access lasts until then. */
    graceEndsAt: current.grace_period_ends_at ?? null,
    canCancel: current.can_cancel,
    canResume: current.can_resume,
  }));
export type CurrentSubscription = z.output<typeof currentSchema>;

/** No subscription is a 200 with an empty body, which axios reads as "". */
const noneSchema = z.union([z.literal(""), z.null(), z.undefined()]).transform(() => null);

const subscriptionKeys = {
  all: ["patient", "subscription"] as const,
  plans: () => ["patient", "subscription-plans"] as const,
};

/** The plan they're on; null with none (a cancelled or completed one counts as none). */
export const currentSubscriptionQuery = () =>
  queryOptions({
    queryKey: subscriptionKeys.all,
    queryFn: () =>
      request(z.union([noneSchema, currentSchema]), { url: "/api/payments/subscription" }),
  });

const planSchema = z
  .object({
    sqid: z.string(),
    name: text,
    price: z.number(),
    interval,
    description: optionalText,
    features: z.array(z.string()).catch([]),
    paystack_plan_code: optionalText,
  })
  .transform((plan) => ({
    id: plan.sqid,
    name: plan.name,
    price: plan.price,
    every: plan.interval,
    description: plan.description,
    features: plan.features,
    /** What subscribing sends; a plan without one can't be paid for yet. */
    code: plan.paystack_plan_code,
  }));
export type PatientPlan = z.output<typeof planSchema>;

/** The plans a patient can choose. */
export const patientPlansQuery = () =>
  queryOptions({
    queryKey: subscriptionKeys.plans(),
    queryFn: () => request(z.array(planSchema), { url: "/api/payments/plans/role/patient" }),
    staleTime: 5 * 60_000,
  });

/**
 * Start a plan (`POST /api/payments/subscribe`): the reply has the Paystack page to pay on. A
 * patient with no verified email gets a 400 with code `email_required`.
 */
export function useSubscribe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      request(z.object({ authorization_url: z.url() }), {
        method: "POST",
        url: "/api/payments/subscribe",
        data: { plan: code },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: subscriptionKeys.all }),
  });
}

/** Stop the plan renewing, or let it renew again (`POST /api/payments/cancel`, `/resume`). */
export function useChangeRenewal() {
  return useMutation({
    mutationFn: (change: "cancel" | "resume") =>
      request(z.unknown(), { method: "POST", url: `/api/payments/${change}` }),
  });
}
