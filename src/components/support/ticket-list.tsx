import { CaretRightIcon, FileTextIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { DashboardTable } from "@/components/dashboard/dashboard-table";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { UnfoldMoreIcon } from "@/components/hugeicons";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { type TicketSort, ticketSortLabels, type TicketSummary } from "@/lib/facility-tickets";
import { formatDayAndTime } from "@/lib/format";

/** The pages a ticket opens on: the hospital's, and the support desk's. */
type TicketPage = "/hospital/admin/help/$ticketId" | "/admin/support/tickets/$ticketId";

/** What a list shows of its tickets, for the side reading it. */
type Columns<T> = {
  /** After the number, under the title. */
  detail: (ticket: T) => string | null;
  /** The column after the title, e.g. its category or its hospital. */
  about: { label: string; of: (ticket: T) => ReactNode };
  urgency: { label: string; of: (ticket: T) => ReactNode };
  status: (ticket: T) => ReactNode;
  /** What's unread, in red by the time: "New reply". */
  unread: (ticket: T) => string | null;
};

/**
 * A page of support tickets: a table once its card (a `@container`) fits every column; below
 * that, a list where each ticket's details wrap under its title.
 */
export function TicketList<T extends TicketSummary>({
  tickets,
  columns,
  to,
  empty,
  sort,
  onSortChange,
}: {
  /** Not given while they load. */
  tickets: T[] | undefined;
  columns: Columns<T>;
  /** Where View goes. */
  to: TicketPage;
  empty: { title?: string; description: string } | null;
  sort: TicketSort;
  onSortChange: (sort: TicketSort) => void;
}) {
  // When the page opened, for "Today".
  const [now] = useState(() => new Date());
  const title = (ticket: T) => <Title ticket={ticket} detail={columns.detail(ticket)} />;
  const lastUpdate = (ticket: T) => (
    <LastUpdate at={ticket.updatedAt} now={now} unread={columns.unread(ticket)} />
  );

  return (
    <>
      <div className="hidden @4xl:block">
        <DashboardTable
          // The last row keeps its divider to separate the table from the pagination.
          className="type-body-sm-regular [&_tbody_tr:last-child]:border-b"
          columns={[
            { label: "Ticket", className: "type-body-sm-regular" },
            { label: columns.about.label, className: "w-[17%] type-body-sm-regular" },
            { label: columns.urgency.label, className: "w-[11%] type-body-sm-regular" },
            {
              label: "Last update",
              className: "w-[18%] type-body-sm-regular",
              header: (
                <button
                  type="button"
                  onClick={() => onSortChange(sort === "latest" ? "oldest" : "latest")}
                  aria-label={`Last update, ${ticketSortLabels[sort].toLowerCase()} first`}
                  className="inline-flex items-center gap-1 rounded-sm outline-none hover:text-fg-heading focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Last update
                  <UnfoldMoreIcon className="size-4" />
                </button>
              ),
            },
            { label: "Status", className: "w-32 type-body-sm-regular" },
            { label: "Actions", hideLabel: true, className: "w-24" },
          ]}
          loading={!tickets}
          empty={empty?.description}
          emptyTitle={empty?.title}
        >
          {tickets?.map((ticket) => (
            <TableRow key={ticket.id}>
              <TableCell>{title(ticket)}</TableCell>
              <TableCell className="whitespace-normal text-fg-heading">
                {columns.about.of(ticket)}
              </TableCell>
              <TableCell>{columns.urgency.of(ticket)}</TableCell>
              <TableCell>{lastUpdate(ticket)}</TableCell>
              <TableCell>{columns.status(ticket)}</TableCell>
              <TableCell className="text-right">
                <ViewButton ticket={ticket} to={to} />
              </TableCell>
            </TableRow>
          ))}
        </DashboardTable>
      </div>

      <div className="mt-4 border-t @4xl:hidden">
        {empty ? (
          <EmptyState compact title={empty.title} description={empty.description} />
        ) : !tickets ? (
          <ListSkeleton className="py-4" />
        ) : (
          <ul aria-label="Tickets">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="flex flex-col gap-3 border-b px-1 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1 type-body-sm-regular">{title(ticket)}</div>
                  <ViewButton ticket={ticket} to={to} />
                </div>
                {/* Lined up under the title, past the icon. */}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pl-12 @xl:grid-cols-4">
                  <Detail label={columns.about.label}>{columns.about.of(ticket)}</Detail>
                  <Detail label={columns.urgency.label}>{columns.urgency.of(ticket)}</Detail>
                  <Detail label="Last update">{lastUpdate(ticket)}</Detail>
                  <Detail label="Status">{columns.status(ticket)}</Detail>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Title({ ticket, detail }: { ticket: TicketSummary; detail: string | null }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-9 shrink-0 place-content-center rounded-md border bg-background text-fg-body">
        <FileTextIcon className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="line-clamp-2 whitespace-normal text-fg-heading">{ticket.title}</span>
        <span className="truncate text-fg-caption">
          {[`#${ticket.id}`, detail].filter(Boolean).join(" · ")}
        </span>
      </div>
    </div>
  );
}

/** The day, then the time under it; in red with what's unread until the ticket's opened. */
function LastUpdate({ at, now, unread }: { at: string; now: Date; unread: string | null }) {
  const { day, time } = formatDayAndTime(new Date(at), now);
  return (
    <div className="flex flex-col">
      <span className="text-fg-heading">{day}</span>
      {unread ? (
        <span className="whitespace-normal text-error-500">
          {time} · {unread}
        </span>
      ) : (
        <span className="text-fg-caption">{time}</span>
      )}
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <dt className="type-caption text-fg-caption">{label}</dt>
      <dd className="type-caption text-fg-heading">{children}</dd>
    </div>
  );
}

function ViewButton({ ticket, to }: { ticket: TicketSummary; to: TicketPage }) {
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="gap-1 bg-card type-caption-semibold font-sans text-fg-heading"
    >
      <Link to={to} params={{ ticketId: ticket.id }} aria-label={`View ${ticket.title}`}>
        View
        <CaretRightIcon data-icon="inline-end" className="size-3" />
      </Link>
    </Button>
  );
}
