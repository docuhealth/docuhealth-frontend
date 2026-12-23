import type { ReactNode } from "react";
import { OrderCard } from "@/components/dashboard/order-card";
import { Tag } from "@/components/dashboard/tag";
import { TickIcon } from "@/components/hugeicons";
import { TicketMessageBubble } from "@/components/support/ticket-message-bubble";
import { messagesByDay, type TicketDetails } from "@/lib/facility-tickets";
import { formatDayMonthTime, plural } from "@/lib/format";

/**
 * Everything the hospital and support have said on a ticket, by day, and who closed it and when.
 * `side` is who's reading (their own messages are on the right), `other` who they're talking to;
 * `children` goes under it: a reply box, or a way to open the ticket again.
 */
export function TicketConversation({
  ticket,
  side,
  other,
  children,
}: {
  ticket: TicketDetails;
  side: "facility" | "support";
  /** "DocuHealth Support", or the hospital's name. */
  other: string;
  children: ReactNode;
}) {
  return (
    <OrderCard
      title="Conversation"
      description={`Messages between you and ${other}.`}
      action={<Tag tone="info">{plural(ticket.messages.length, "message")}</Tag>}
    >
      <div className="flex flex-col gap-4">
        {messagesByDay(ticket.messages).map(({ day, messages }) => (
          <section key={day} aria-label={day} className="flex flex-col gap-4">
            <p
              aria-hidden
              className="flex items-center gap-3 type-caption text-fg-caption before:h-px before:flex-1 before:bg-divider after:h-px after:flex-1 after:bg-divider"
            >
              {day}
            </p>
            <ol className="flex flex-col gap-4">
              {messages.map((message) => (
                <TicketMessageBubble
                  key={message.id}
                  message={message}
                  ours={message.from === side}
                  other={other}
                />
              ))}
            </ol>
          </section>
        ))}

        {ticket.resolvedAt && (
          <p className="flex max-w-full items-center gap-1.5 self-center rounded-xl bg-success-100 px-3 py-1 text-center type-caption-medium text-success-700">
            <TickIcon aria-hidden className="size-3.5 shrink-0" />
            Ticket marked as resolved by {ticket.resolvedBy} ·{" "}
            {formatDayMonthTime(new Date(ticket.resolvedAt))}
          </p>
        )}

        {children}
      </div>
    </OrderCard>
  );
}
