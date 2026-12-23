import { CheckCircleIcon, TicketIcon, XCircleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { PeriodSelect } from "@/components/dashboard/period-select";
import { StatCard, StatGrid } from "@/components/dashboard/stat-card";
import { Trend } from "@/components/dashboard/trend";
import { Clock01Icon } from "@/components/hugeicons";
import {
  type DeskStat,
  deskOverviewQuery,
  newTicketCountQuery,
} from "@/features/support-desk/api/pending-desk";
import { AttentionCard } from "@/features/support-desk/components/attention-card";
import { DeskTicketCard } from "@/features/support-desk/components/desk-ticket-card";
import { IssueTypesCard } from "@/features/support-desk/components/issue-types-card";
import { formatLongDate, greetingFor, plural } from "@/lib/format";
import { type Period, previousPeriodLabels } from "@/lib/period";

/**
 * The support desk's home: how many tickets came in and where they stand, what's waiting for an
 * answer, what hospitals write about, and the latest tickets. `name` is who to greet, if known.
 */
export function DeskOverview({ name }: { name: string | null }) {
  // When the page opened; the greeting doesn't need to tick over while it stays open.
  const [now] = useState(() => new Date());
  const [period, setPeriod] = useState<Period>("month");
  const { data, isError } = useQuery(deskOverviewQuery(period));
  const { data: waiting = 0 } = useQuery(newTicketCountQuery());

  const stat = (icon: ReactNode, label: string, value?: DeskStat, goodWhen?: "up" | "down") => (
    <StatCard
      icon={icon}
      label={label}
      value={value ? value.count.toLocaleString("en-GB") : isError ? "—" : "…"}
      note={
        !value ? (
          isError ? (
            "Couldn’t load"
          ) : (
            "Loading"
          )
        ) : !data?.total.count ? (
          "No tickets yet"
        ) : (
          <Trend
            change={value.change}
            since={previousPeriodLabels[period]}
            goodWhen={goodWhen ?? "up"}
          />
        )
      }
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="type-h4">{[greetingFor(now), name].filter(Boolean).join(", ")}</h1>
          <p className="type-body-sm-regular text-fg-caption">
            {formatLongDate(now)} ·{" "}
            {waiting
              ? `${plural(waiting, "new ticket")} waiting to be picked up.`
              : "Everything hospitals need from you, in one place."}
          </p>
        </div>
        <PeriodSelect value={period} onChange={setPeriod} />
      </div>

      <StatGrid aria-label="Tickets">
        {stat(<TicketIcon />, "Total tickets", data?.total)}
        {stat(<CheckCircleIcon />, "Resolved tickets", data?.resolved)}
        {stat(<Clock01Icon />, "Tickets in progress", data?.inProgress)}
        {stat(<XCircleIcon />, "Unresolved tickets", data?.unresolved, "down")}
      </StatGrid>

      <div className="grid gap-6 xl:grid-cols-2">
        <AttentionCard tickets={data?.attention} failed={isError} now={now} />
        <IssueTypesCard now={now} />
      </div>

      <DeskTicketCard name="overview" heading="Recent tickets" pageSize={5} />
    </div>
  );
}
