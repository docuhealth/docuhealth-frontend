import { CaretRightIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { CountTab, CountTabsList } from "@/components/dashboard/count-tabs";
import { DashboardTable } from "@/components/dashboard/dashboard-table";
import { FilterSelect } from "@/components/dashboard/filter-select";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { SearchField } from "@/components/dashboard/search-field";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { Tag } from "@/components/dashboard/tag";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import {
  type DeskHospital,
  deskHospitalsQuery,
  type HospitalPlan,
  hospitalPlanLabels,
  type HospitalTab,
} from "@/features/support-desk/api/pending-desk";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { type TicketSort, ticketSortLabels } from "@/lib/facility-tickets";
import { formatTimeAgo, plural } from "@/lib/format";
import { useListState, usePageInRange } from "@/lib/list-memory";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
const tabLabels = {
  all: "All hospitals",
  open: "With open tickets",
  ...hospitalPlanLabels,
} as const satisfies Record<HospitalTab, string>;
const tabs = Object.keys(tabLabels) as HospitalTab[];
const plans = { all: "All plans", ...hospitalPlanLabels };

// The narrower the card, the fewer columns; a phone's cards show them all again.
const columns = {
  contact: "hidden w-[26%] @2xl:table-cell",
  open: "w-28",
  last: "hidden w-36 @3xl:table-cell",
  plan: "hidden w-32 @xl:table-cell",
};

/** The hospitals on DocuHealth, with how many tickets each has; one opens its own tickets. */
export function DeskHospitals() {
  // When the page opened, for "2 hours ago".
  const [now] = useState(() => new Date());
  const [tab, setTab] = useListState<HospitalTab>("support-desk.hospitals.tab", "all");
  const [search, setSearch] = useListState("support-desk.hospitals.search", "");
  const [plan, setPlan] = useListState<HospitalPlan | "all">("support-desk.hospitals.plan", "all");
  const [sort, setSort] = useListState<TicketSort>("support-desk.hospitals.sort", "latest");
  const [page, setPage] = useListState("support-desk.hospitals.page", 1);
  const term = useDebouncedValue(search.trim());
  // A plan's own tab has already chosen it.
  const planTab = tab === "enterprise" || tab === "standard";
  const { data, error } = useQuery(
    deskHospitalsQuery({
      tab,
      search: term,
      plan: planTab || plan === "all" ? undefined : plan,
      sort,
      page,
      pageSize: PAGE_SIZE,
    }),
  );
  usePageInRange(error, page, setPage);

  const empty =
    error && !data
      ? "We couldn’t load the hospitals. Try again in a moment."
      : data?.items.length === 0 &&
        (term || plan !== "all" || tab !== "all"
          ? "No hospitals match your search."
          : "Hospitals and their tickets will appear here.");

  const filterBy =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-0.5">
        <h1 className="type-h4">Hospitals</h1>
        <p className="type-body-sm-regular text-fg-caption">
          {data && data.counts.all > 0 && `${plural(data.counts.all, "hospital")}. `}Open a hospital
          to see its tickets.
        </p>
      </div>

      <section aria-label="Hospitals" className="@container min-w-0 rounded-xl border bg-card p-4">
        <header className="flex flex-wrap items-center gap-4">
          <SearchField
            size="lg"
            label="Search hospitals"
            placeholder="Search hospitals or contacts"
            value={search}
            onChange={filterBy(setSearch)}
            className="@3xl:w-96"
          />
          <div className="flex w-full flex-wrap items-center gap-3 @sm:gap-4 @3xl:ml-auto @3xl:w-auto">
            {!planTab && (
              <FilterSelect
                label="Plan"
                value={plan}
                options={plans}
                onChange={filterBy(setPlan)}
                className="flex-1 @3xl:flex-none"
              />
            )}
            <FilterSelect
              label="Sort"
              value={sort}
              options={ticketSortLabels}
              display={(value) => `Sort by: ${ticketSortLabels[value]}`}
              onChange={filterBy(setSort)}
              className="min-w-fit flex-1 @3xl:flex-none"
            />
          </div>
        </header>

        <Tabs
          value={tab}
          onValueChange={(next) => filterBy(setTab)(next as HospitalTab)}
          className="mt-2 gap-0"
        >
          <CountTabsList className="-mx-4 w-auto px-4">
            {tabs.map((value) => (
              <CountTab key={value} value={value} count={data?.counts[value]}>
                {tabLabels[value]}
              </CountTab>
            ))}
          </CountTabsList>
        </Tabs>

        <DashboardTable
          className="type-body-sm-regular [&_tbody_tr:last-child]:border-b"
          columns={[
            { label: "Hospital", className: "type-body-sm-regular" },
            { label: "Contact", className: cn(columns.contact, "type-body-sm-regular") },
            { label: "Open tickets", className: cn(columns.open, "type-body-sm-regular") },
            { label: "Last ticket", className: cn(columns.last, "type-body-sm-regular") },
            { label: "Plan", className: cn(columns.plan, "type-body-sm-regular") },
            { label: "Actions", hideLabel: true, className: "w-24" },
          ]}
          loading={!data}
          empty={empty}
          emptyTitle={data?.counts.all === 0 && !term ? "No hospitals yet" : undefined}
        >
          {data?.items.map((hospital) => (
            <Row key={hospital.id} hospital={hospital} now={now} />
          ))}
        </DashboardTable>

        {data && data.total > 0 && (
          <TablePagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            onPageChange={setPage}
          />
        )}
      </section>
    </div>
  );
}

function Row({ hospital, now }: { hospital: DeskHospital; now: Date }) {
  const { openTickets, lastTicketAt } = hospital;
  return (
    <TableRow>
      <TableCell>
        <div className="flex min-w-0 items-center gap-3">
          <PersonAvatar name={hospital.name} src={null} />
          {/* Two lines for a long name, which is what tells two hospitals apart. */}
          <span className="flex min-w-0 flex-col whitespace-normal">
            <span className="line-clamp-2 text-fg-heading">{hospital.name}</span>
            <span className="truncate text-fg-caption">{hospital.city}</span>
          </span>
        </div>
      </TableCell>
      <TableCell className={columns.contact}>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-fg-heading">{hospital.contact}</span>
          <span className="truncate text-fg-caption">{hospital.email}</span>
        </span>
      </TableCell>
      <TableCell>
        {openTickets > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-warning-500" />
            {openTickets} open
          </span>
        ) : (
          "None"
        )}
      </TableCell>
      <TableCell className={columns.last}>
        <span className="flex flex-col">
          <span className="text-fg-heading">
            {lastTicketAt ? formatTimeAgo(new Date(lastTicketAt), now) : "—"}
          </span>
          <span className="text-fg-caption">{plural(hospital.totalTickets, "ticket")} in all</span>
        </span>
      </TableCell>
      <TableCell className={columns.plan}>
        <Tag tone={hospital.plan === "enterprise" ? "info" : "neutral"}>
          {hospitalPlanLabels[hospital.plan]}
        </Tag>
      </TableCell>
      <TableCell className="text-right">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="gap-1 bg-card type-caption-semibold font-sans text-fg-heading"
        >
          <Link
            to="/admin/support/hospitals/$hospitalId"
            params={{ hospitalId: hospital.id }}
            aria-label={`View ${hospital.name}`}
          >
            View
            <CaretRightIcon data-icon="inline-end" className="size-3" />
          </Link>
        </Button>
      </TableCell>
    </TableRow>
  );
}
