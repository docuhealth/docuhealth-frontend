import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { CountTab, CountTabsList } from "@/components/dashboard/count-tabs";
import { FilterSelect } from "@/components/dashboard/filter-select";
import { SearchField } from "@/components/dashboard/search-field";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { TicketList } from "@/components/support/ticket-list";
import { Tabs } from "@/components/ui/tabs";
import {
  type DeskTab,
  deskTabLabels,
  type DeskTicket,
  deskTicketsQuery,
  hospitalNamesQuery,
} from "@/features/support-desk/api/pending-desk";
import { DeskStatusTag } from "@/features/support-desk/components/desk-status-tag";
import { Priority } from "@/features/support-desk/components/priority";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ticketCategoryLabels, type TicketSort, ticketSortLabels } from "@/lib/facility-tickets";
import { useListState, usePageInRange } from "@/lib/list-memory";

const tabs = Object.keys(deskTabLabels) as DeskTab[];

/**
 * Tickets by status, from every hospital or one (`hospital`: picking another goes to its page).
 * `heading` replaces the search box, for the overview's short list; `name` keeps each list's
 * filters apart while a ticket is open.
 */
export function DeskTicketCard({
  name,
  heading,
  hospital,
  pageSize = 10,
}: {
  name: string;
  heading?: string;
  hospital?: { id: string; name: string };
  pageSize?: number;
}) {
  const navigate = useNavigate();
  const [tab, setTab] = useListState<DeskTab>(`support-desk.${name}.tab`, "all");
  const [search, setSearch] = useListState(`support-desk.${name}.search`, "");
  const [chosen, setChosen] = useListState(`support-desk.${name}.hospital`, "all");
  const [sort, setSort] = useListState<TicketSort>(`support-desk.${name}.sort`, "latest");
  const [page, setPage] = useListState(`support-desk.${name}.page`, 1);
  const term = useDebouncedValue(search.trim());
  const only = hospital?.id ?? (chosen === "all" ? undefined : chosen);
  const { data, error } = useQuery(
    deskTicketsQuery({ tab, search: term, hospital: only, sort, page, pageSize }),
  );
  usePageInRange(error, page, setPage);
  const { data: hospitals = [] } = useQuery(hospitalNamesQuery());

  const narrowed = !!term || chosen !== "all";
  // A failed refresh keeps the tickets already on screen.
  const empty =
    error && !data
      ? { description: "We couldn’t load the tickets. Try again in a moment." }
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

  function pickHospital(id: string) {
    if (!hospital) filterBy(setChosen)(id);
    else if (id === "all") void navigate({ to: "/admin/support/tickets" });
    else void navigate({ to: "/admin/support/hospitals/$hospitalId", params: { hospitalId: id } });
  }

  return (
    <section
      aria-label={heading ?? "Tickets"}
      className="@container min-w-0 rounded-xl border bg-card p-4"
    >
      <header className="flex flex-wrap items-center gap-4">
        {heading ? (
          <h2 className="type-h5">{heading}</h2>
        ) : (
          <SearchField
            size="lg"
            label={hospital ? "Search this hospital’s tickets" : "Search tickets"}
            placeholder={
              hospital ? "Search this hospital’s tickets" : "Search by ticket, ID or hospital"
            }
            value={search}
            onChange={filterBy(setSearch)}
            className="@3xl:w-96"
          />
        )}
        <div className="flex w-full flex-wrap items-center gap-3 @sm:gap-4 @3xl:ml-auto @3xl:w-auto">
          <FilterSelect
            label="Hospital"
            value={only ?? "all"}
            options={{
              all: "All hospitals",
              // Its own name before the others' have loaded.
              ...(hospital && { [hospital.id]: hospital.name }),
              ...Object.fromEntries(hospitals.map(({ id, name: label }) => [id, label])),
            }}
            onChange={pickHospital}
            className="min-w-0 flex-1 @3xl:max-w-60 @3xl:flex-none"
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
        onValueChange={(next) => filterBy(setTab)(next as DeskTab)}
        className="mt-2 gap-0"
      >
        {/* Ruled edge to edge, past the card's padding. */}
        <CountTabsList className="-mx-4 w-auto px-4">
          {tabs.map((value) => (
            <CountTab key={value} value={value} count={data?.counts[value]}>
              {deskTabLabels[value]}
            </CountTab>
          ))}
        </CountTabsList>
      </Tabs>

      <TicketList
        tickets={data?.items}
        columns={{
          detail: (ticket) => (hospital ? null : ticketCategoryLabels[ticket.category]),
          about: hospital
            ? {
                label: "Category",
                of: (ticket) => (
                  <TwoLines
                    top={ticketCategoryLabels[ticket.category]}
                    under={`By ${ticket.submittedBy}`}
                  />
                ),
              }
            : {
                label: "Hospital",
                of: ({ hospital: from }: DeskTicket) => (
                  <TwoLines top={from.name} under={from.city} />
                ),
              },
          urgency: { label: "Priority", of: (ticket) => <Priority urgency={ticket.urgency} /> },
          status: (ticket) => <DeskStatusTag status={ticket.status} />,
          unread: (ticket) => (ticket.hospitalReplied ? "Hospital replied" : null),
        }}
        to="/admin/support/tickets/$ticketId"
        empty={empty}
        sort={sort}
        onSortChange={filterBy(setSort)}
      />

      {data && data.total > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          total={data.total}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}

function TwoLines({ top, under }: { top: string; under: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="line-clamp-2">{top}</span>
      <span className="truncate text-fg-caption">{under}</span>
    </span>
  );
}

const emptyIn = {
  all: {
    title: "No tickets yet",
    description: "Tickets from hospitals will appear here with their priority and status.",
  },
  new: {
    title: "You’re all caught up",
    description: "When a hospital sends a ticket, it’ll show up here.",
  },
  in_progress: {
    title: "Nothing in progress",
    description: "Tickets you’re working on will show up here.",
  },
  resolved: {
    title: "No resolved tickets",
    description: "Tickets that have been sorted out will show up here.",
  },
} as const satisfies Record<DeskTab, { title: string; description: string }>;
