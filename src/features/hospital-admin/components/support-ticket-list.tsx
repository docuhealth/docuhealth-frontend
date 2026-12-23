import { CaretRightIcon, FileTextIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { DashboardTable } from "@/components/dashboard/dashboard-table";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { UnfoldMoreIcon } from "@/components/hugeicons";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  type SupportTicket,
  ticketCategoryLabels,
  type TicketSort,
  ticketSortLabels,
  ticketUrgencyLabels,
} from "@/features/hospital-admin/api/pending-support";
import { SupportStatusTag } from "@/features/hospital-admin/components/support-status-tag";
import { formatDayAndTime } from "@/lib/format";

/**
 * A page of support tickets: a table once its card (a `@container`) fits every column; below
 * that, a list where each ticket's details wrap under its title.
 */
export function SupportTicketList({
  tickets,
  empty,
  sort,
  onSortChange,
}: {
  /** Not given while they load. */
  tickets: SupportTicket[] | undefined;
  empty: { title?: string; description: string } | null;
  sort: TicketSort;
  onSortChange: (sort: TicketSort) => void;
}) {
  // When the page opened, for "Today".
  const [now] = useState(() => new Date());

  return (
    <>
      <div className="hidden @4xl:block">
        <DashboardTable
          // The last row keeps its divider to separate the table from the pagination.
          className="type-body-sm-regular [&_tbody_tr:last-child]:border-b"
          columns={[
            { label: "Ticket", className: "type-body-sm-regular" },
            { label: "Category", className: "w-[17%] type-body-sm-regular" },
            { label: "Urgency", className: "w-[11%] type-body-sm-regular" },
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
              <TableCell>
                <Ticket ticket={ticket} />
              </TableCell>
              <TableCell className="whitespace-normal text-fg-heading">
                {ticketCategoryLabels[ticket.category]}
              </TableCell>
              <TableCell>{ticketUrgencyLabels[ticket.urgency]}</TableCell>
              <TableCell>
                <LastUpdate ticket={ticket} now={now} />
              </TableCell>
              <TableCell>
                <SupportStatusTag status={ticket.status} />
              </TableCell>
              <TableCell className="text-right">
                <ViewButton ticket={ticket} />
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
                  <div className="min-w-0 flex-1 type-body-sm-regular">
                    <Ticket ticket={ticket} />
                  </div>
                  <ViewButton ticket={ticket} />
                </div>
                {/* Lined up under the title, past the icon. */}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pl-12 @xl:grid-cols-4">
                  <Detail label="Category">{ticketCategoryLabels[ticket.category]}</Detail>
                  <Detail label="Urgency">{ticketUrgencyLabels[ticket.urgency]}</Detail>
                  <Detail label="Last update">
                    <LastUpdate ticket={ticket} now={now} />
                  </Detail>
                  <Detail label="Status">
                    <SupportStatusTag status={ticket.status} />
                  </Detail>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Ticket({ ticket }: { ticket: SupportTicket }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-9 shrink-0 place-content-center rounded-md border bg-background text-fg-body">
        <FileTextIcon className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="line-clamp-2 whitespace-normal text-fg-heading">{ticket.title}</span>
        <span className="truncate text-fg-caption">
          #{ticket.id} · {ticket.submittedBy}
        </span>
      </div>
    </div>
  );
}

/** The day, then the time under it; in red with "New reply" until the ticket's opened. */
function LastUpdate({ ticket, now }: { ticket: SupportTicket; now: Date }) {
  const { day, time } = formatDayAndTime(new Date(ticket.updatedAt), now);
  return (
    <div className="flex flex-col">
      <span className="text-fg-heading">{day}</span>
      {ticket.newReply ? (
        <span className="text-error-500">{time} · New reply</span>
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

function ViewButton({ ticket }: { ticket: SupportTicket }) {
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="gap-1 bg-card type-caption-semibold font-sans text-fg-heading"
    >
      <Link
        to="/hospital/admin/help/$ticketId"
        params={{ ticketId: ticket.id }}
        aria-label={`View ${ticket.title}`}
      >
        View
        <CaretRightIcon data-icon="inline-end" className="size-3" />
      </Link>
    </Button>
  );
}
