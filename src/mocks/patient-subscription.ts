import { HttpResponse, http } from "msw";
import { env } from "@/env";

// The demo patient's own plan (22 Dec handoff). As the API does, a change shows only a few seconds
// later, once "Paystack" confirms it. In the demo, a payment always goes through.

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const CONFIRMED_AFTER = 4000;

const plans = [
  ["plan-basic", "Basic", 1500, "monthly", ["Vital signs and trends", "Appointment reminders"]],
  [
    "plan-family",
    "Family",
    15000,
    "annually",
    ["Everything in Basic", "Cover up to five dependants", "Priority support"],
  ],
].map(([sqid, name, price, interval, features], index) => ({
  id: index + 1,
  sqid: sqid as string,
  name: name as string,
  price: price as number,
  interval: interval as string,
  features: features as string[],
  description: "",
  role: "patient",
  paystack_plan_code: `PLN_${String(sqid)}`,
}));

type Status = "pending" | "active" | "non_renewing";
let current: { plan: (typeof plans)[number]; status: Status; next?: Status; at: number } | null =
  null;

function settle() {
  if (current?.next && Date.now() - current.at >= CONFIRMED_AFTER) {
    current = { plan: current.plan, status: current.next, at: Date.now() };
  }
  return current;
}

function move(from: Status, to: Status) {
  const now = settle();
  if (now?.status !== from) {
    return HttpResponse.json({ detail: "There is no plan to change." }, { status: 400 });
  }
  current = { ...now, next: to, at: Date.now() };
  return new HttpResponse(null, { status: 200 });
}

export const patientSubscriptionHandlers = [
  http.get(api("/api/payments/subscription"), () => {
    const now = settle();
    // No subscription: a 200 with nothing in it.
    if (!now) return new HttpResponse(null, { status: 200 });
    const next = new Date();
    next.setMonth(next.getMonth() + (now.plan.interval === "annually" ? 12 : 1));
    return HttpResponse.json({
      status: now.status,
      plan: {
        name: now.plan.name,
        interval: now.plan.interval,
        price: now.plan.price,
        features: now.plan.features,
        paystack_plan_code: now.plan.paystack_plan_code,
      },
      start_date: new Date().toISOString(),
      next_payment_date: now.status === "pending" ? null : next.toISOString(),
      end_date: null,
      grace_period_ends_at: null,
      can_cancel: now.status === "active",
      can_resume: now.status === "non_renewing",
    });
  }),
  http.get(api("/api/payments/plans/role/patient"), () => HttpResponse.json(plans)),
  http.post(api("/api/payments/subscribe"), async ({ request }) => {
    const { plan: code } = (await request.clone().json()) as { plan?: string };
    const plan = plans.find((each) => each.paystack_plan_code === code);
    // A hospital's plan: its own mock answers.
    if (!plan) return undefined;
    current = { plan, status: "pending", next: "active", at: Date.now() };
    return HttpResponse.json(
      {
        sqid: "sub-me",
        status: "pending",
        authorization_url: "https://checkout.paystack.com/mock",
      },
      { status: 201 },
    );
  }),
  http.post(api("/api/payments/cancel"), () => move("active", "non_renewing")),
  http.post(api("/api/payments/resume"), () => move("non_renewing", "active")),
];
