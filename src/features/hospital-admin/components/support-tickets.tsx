import { PlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CountTab, CountTabsList } from "@/components/dashboard/count-tabs";
import { FilterSelect } from "@/components/dashboard/filter-select";
import { SearchField } from "@/components/dashboard/search-field";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { TicketList } from "@/components/support/ticket-list";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import {
  ticketListQuery,
  TICKETS_PAGE_SIZE,
  type TicketTab,
  ticketTabLabels,
} from "@/features/hospital-admin/api/pending-support";
import { SupportRequestDialog } from "@/features/hospital-admin/components/support-request-dialog";
import { SupportStatusTag } from "@/features/hospital-admin/components/support-status-tag";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  ticketCategoryLabels,
  type TicketSort,
  ticketSortLabels,
  ticketUrgencyLabels,
} from "@/lib/facility-tickets";
import { useListState, usePageInRange } from "@/lib/list-memory";
import { type Period, periodLabels } from "@/lib/period";

const tabs = Object.keys(ticketTabLabels) as TicketTab[];
const periods = { all: "All time", ...periodLabels };

/** Help & Support: report an issue to the DocuHealth team, and follow every ticket. */
export function SupportTickets() {
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useListState<TicketTab>("hospital-admin.support.tab", "all");
  const [search, setSearch] = useListState("hospital-admin.support.search", "");
  const [period, setPeriod] = useListState<Period | "all">("hospital-admin.support.period", "all");
  const [sort, setSort] = useListState<TicketSort>("hospital-admin.support.sort", "latest");
  const [page, setPage] = useListState("hospital-admin.support.page", 1);
  const term = useDebouncedValue(search.trim());
  const { data, error } = useQuery(ticketListQuery({ tab, search: term, period, sort, page }));
  usePageInRange(error, page, setPage);

  const narrowed = !!term || period !== "all";
  // A failed refresh keeps the tickets already on screen.
  const empty =
    error && !data
      ? { description: "We couldn’t load your tickets. Try again in a moment." }
      : data?.items.length === 0
        ? narrowed
          ? { description: "No tickets match your search." }
          : emptyIn[tab]
        : null;

  /** Changes a filter, back on the first page. */
  const filterBy =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="type-h4">Help & Support</h1>
          <p className="type-body-sm-regular text-fg-caption">
            Report an issue to the DocuHealth team and track every ticket.
          </p>
        </div>
        <Button
          className="h-12 w-full gap-2 px-4 type-heading-sm has-data-[icon=inline-start]:pl-4 sm:w-auto"
          onClick={() => setSending(true)}
        >
          <PlusIcon data-icon="inline-start" className="size-5" />
          Send request
        </Button>
      </div>

      <section aria-label="Tickets" className="@container rounded-xl border bg-card p-4">
        <header className="flex flex-wrap items-center gap-4">
          <SearchField
            size="lg"
            label="Search tickets"
            placeholder="Search by ticket title or ID"
            value={search}
            onChange={filterBy(setSearch)}
            className="@3xl:w-96"
          />
          <div className="flex w-full flex-wrap items-center gap-3 @sm:gap-4 @3xl:ml-auto @3xl:w-auto">
            <FilterSelect
              label="Period"
              value={period}
              options={periods}
              onChange={filterBy(setPeriod)}
              className="flex-1 @3xl:flex-none"
            />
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
          onValueChange={(next) => filterBy(setTab)(next as TicketTab)}
          className="mt-2 gap-0"
        >
          {/* Ruled edge to edge, past the card's padding. */}
          <CountTabsList className="-mx-4 w-auto px-4">
            {tabs.map((value) => (
              <CountTab key={value} value={value} count={data?.counts[value]}>
                {ticketTabLabels[value]}
              </CountTab>
            ))}
          </CountTabsList>
        </Tabs>

        <TicketList
          tickets={data?.items}
          columns={{
            detail: (ticket) => ticket.submittedBy,
            about: { label: "Category", of: (ticket) => ticketCategoryLabels[ticket.category] },
            urgency: { label: "Urgency", of: (ticket) => ticketUrgencyLabels[ticket.urgency] },
            status: (ticket) => <SupportStatusTag status={ticket.status} />,
            unread: (ticket) => (ticket.newReply ? "New reply" : null),
          }}
          to="/hospital/admin/help/$ticketId"
          empty={empty}
          sort={sort}
          onSortChange={filterBy(setSort)}
        />

        {data && data.total > 0 && (
          <TablePagination
            page={page}
            pageSize={TICKETS_PAGE_SIZE}
            total={data.total}
            onPageChange={setPage}
          />
        )}
      </section>

      <SupportRequestDialog open={sending} onOpenChange={setSending} />
    </div>
  );
}

const emptyIn = {
  all: {
    title: "No tickets yet",
    description:
      "When you send a request, it will show up here so you can track its progress. Click “Send request” to get started.",
  },
  open: {
    title: "No open tickets",
    description: "Tickets support is still working on will show up here.",
  },
  resolved: {
    title: "No resolved tickets",
    description: "Tickets that have been sorted out will show up here.",
  },
} as const satisfies Record<TicketTab, { title: string; description: string }>;
