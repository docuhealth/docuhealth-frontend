import { Link } from "@tanstack/react-router";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import type { DeskTicket } from "@/features/support-desk/api/pending-desk";
import { Priority } from "@/features/support-desk/components/priority";
import { formatShortTimeAgo } from "@/lib/format";

/** The tickets waiting for an answer: new ones, and those the hospital wrote back on. */
export function AttentionCard({
  tickets,
  failed,
  now,
}: {
  /** Not given while they load. */
  tickets: DeskTicket[] | undefined;
  failed: boolean;
  now: Date;
}) {
  return (
    <DashboardCard
      title="Needs your attention"
      action={
        <Link
          to="/admin/support/tickets"
          className="rounded-sm type-body-sm-medium text-primary hover:underline"
        >
          View all tickets
        </Link>
      }
    >
      {!tickets ? (
        failed ? (
          <EmptyState compact description="We couldn’t load this. Try again in a moment." />
        ) : (
          <ListSkeleton className="py-4" />
        )
      ) : tickets.length === 0 ? (
        <EmptyState
          compact
          className="my-auto"
          title="You’re all caught up"
          description="Nothing needs you right now. New tickets and hospital replies will show up here."
        />
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link
                to="/admin/support/tickets/$ticketId"
                params={{ ticketId: ticket.id }}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border bg-background px-4 py-3 transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex min-w-0 flex-1 basis-44 flex-col gap-0.5">
                  <span className="type-body-sm-medium text-fg-heading">{ticket.title}</span>
                  <span className="type-caption text-fg-caption">
                    {[
                      ticket.hospital.name,
                      `#${ticket.id}`,
                      formatShortTimeAgo(new Date(ticket.updatedAt), now),
                    ].join(" · ")}
                  </span>
                </span>
                <span className="flex items-center gap-2 type-caption text-fg-heading">
                  {ticket.hospitalReplied ? "Hospital replied" : "New"}
                  <Priority urgency={ticket.urgency} tinted />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}
