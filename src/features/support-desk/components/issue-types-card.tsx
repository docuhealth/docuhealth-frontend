import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { FilterSelect } from "@/components/dashboard/filter-select";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { issueTypesQuery } from "@/features/support-desk/api/pending-desk";
import { recentMonths } from "@/features/support-desk/lib/desk";
import { ticketCategoryLabels } from "@/lib/facility-tickets";

/** What hospitals write about in a month: a bar for each category, most tickets first. */
export function IssueTypesCard({ now }: { now: Date }) {
  const months = recentMonths(now);
  const [month, setMonth] = useState(() => Object.keys(months)[0] ?? "");
  const { data, isError } = useQuery(issueTypesQuery(month));
  const most = Math.max(1, ...(data ?? []).map(({ count }) => count));

  return (
    <DashboardCard
      title="Tickets by issue type"
      action={
        <FilterSelect size="sm" label="Month" value={month} options={months} onChange={setMonth} />
      }
    >
      {!data ? (
        isError ? (
          <EmptyState compact description="We couldn’t load this. Try again in a moment." />
        ) : (
          <ListSkeleton className="py-4" />
        )
      ) : data.length === 0 ? (
        <EmptyState
          compact
          className="my-auto"
          title="No tickets yet"
          description="Once hospitals send tickets, you’ll see which issues come up most here."
        />
      ) : (
        <dl className="mt-4 flex flex-col gap-4">
          {data.map(({ category, count }) => (
            <div key={category} className="flex flex-wrap justify-between gap-2">
              <dt className="type-body-sm-medium text-fg-heading">
                {ticketCategoryLabels[category]}
              </dt>
              <dd className="type-caption text-fg-caption">{count}</dd>
              <span aria-hidden className="h-2 w-full overflow-hidden rounded-full bg-line">
                <span
                  className="block h-full rounded-full bg-info-500"
                  style={{ width: `${(count / most) * 100}%` }}
                />
              </span>
            </div>
          ))}
        </dl>
      )}
    </DashboardCard>
  );
}
