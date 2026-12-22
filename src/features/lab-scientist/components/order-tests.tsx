import { OrderCard } from "@/components/dashboard/order-card";
import { StatusPill } from "@/components/dashboard/status-pill";
import type { TestOrder } from "@/features/lab-scientist/api/schemas";
import { testStanding } from "@/features/lab-scientist/lib/stage";

/**
 * Where each test of the order is: they're accepted, uploaded and approved one by one, so they
 * can be at different steps. A result that was sent back says by whom, and why.
 */
export function OrderTests({ order }: { order: TestOrder }) {
  return (
    <OrderCard title="Tests in this order" description="Where each test is now.">
      <ul className="flex flex-col divide-y">
        {order.items.map((item) => {
          const { label, tone } = testStanding(item.status);
          // An order that's rejected whole gives its reason on its own.
          const reason = order.stage !== "rejected" && item.rejectionReason;
          return (
            <li key={item.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="type-body-sm-medium text-fg-heading">{item.name}</span>
                <StatusPill tone={tone}>{label}</StatusPill>
              </div>
              {item.sentBack && (
                <p className="type-body-sm-regular text-error-700">
                  Result sent back by{" "}
                  {item.sentBack.by === "doctor" ? "the doctor" : "the lab admin"}
                  {item.sentBack.reason ? `: ${item.sentBack.reason}` : "."}
                </p>
              )}
              {reason && <p className="type-body-sm-regular text-error-700">{reason}</p>}
            </li>
          );
        })}
      </ul>
    </OrderCard>
  );
}
