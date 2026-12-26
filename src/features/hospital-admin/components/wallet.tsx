import { CreditCardIcon, WalletIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Figure } from "@/components/dashboard/figure";
import { StatCard, StatGrid } from "@/components/dashboard/stat-card";
import { subscriptionQuery } from "@/features/hospital-admin/api/queries";
import { HospitalPlans } from "@/features/hospital-admin/components/hospital-plans";
import { HospitalPlansSoon } from "@/features/hospital-admin/components/hospital-plans-soon";
import { HOSPITAL_PLANS } from "@/lib/coming-soon";

const sentence = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replaceAll(/[_-]/g, " ");

/**
 * The hospital's money with DocuHealth: its wallet (waiting on the backend) and its
 * subscription, whose plans aren't on sale yet (`HOSPITAL_PLANS`).
 */
export function Wallet() {
  const { data } = useQuery(subscriptionQuery());
  const current = data?.current ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-0.5">
        <h1 className="type-h4">Wallet</h1>
        <p className="type-body-sm-regular text-fg-caption">
          Your hospital’s balance and DocuHealth subscription.
        </p>
      </div>

      <StatGrid className="grid-cols-1 sm:grid-cols-2">
        {/* TODO(api): no wallet endpoints yet. */}
        <StatCard
          icon={<WalletIcon />}
          label="Wallet balance"
          value={<Figure value={null} />}
          note="Not available yet"
        />
        <StatCard
          icon={<CreditCardIcon />}
          label="Current plan"
          value={current?.planName ?? (data ? "Free plan" : "…")}
          note={current ? sentence(current.status) : "No paid plan"}
        />
      </StatGrid>

      <section aria-label="Subscription plans" className="rounded-xl border bg-card p-4">
        <h2 className="type-h5">Subscription plans</h2>
        {HOSPITAL_PLANS ? <HospitalPlans /> : <HospitalPlansSoon />}
      </section>
    </div>
  );
}
