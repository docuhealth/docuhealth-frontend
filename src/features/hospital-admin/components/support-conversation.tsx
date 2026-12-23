import { TickIcon } from "@/components/hugeicons";
import { OrderCard } from "@/components/dashboard/order-card";
import { Tag } from "@/components/dashboard/tag";
import { Button } from "@/components/ui/button";
import type { SupportTicketDetail } from "@/features/hospital-admin/api/pending-support";
import { SupportMessage } from "@/features/hospital-admin/components/support-message";
import { SupportReplyBar } from "@/features/hospital-admin/components/support-reply-bar";
import { messagesByDay } from "@/features/hospital-admin/lib/support";
import { formatDayMonthTime, plural } from "@/lib/format";

/**
 * Everything the hospital and support have said on a ticket, by day, with a reply box under it.
 * A resolved one says who closed it and when, and offers to reopen it instead.
 */
export function SupportConversation({
  ticket,
  onReopen,
}: {
  ticket: SupportTicketDetail;
  onReopen: () => void;
}) {
  return (
    <OrderCard
      title="Conversation"
      description="Messages between you and DocuHealth Support."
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
                <SupportMessage key={message.id} message={message} />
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

        {ticket.status === "resolved" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-3">
            <p className="type-body-sm-regular text-fg-caption">
              This ticket is resolved. Reopen it if the issue comes back.
            </p>
            <Button
              variant="outline"
              onClick={onReopen}
              className="h-10 bg-card px-4 type-body-sm-medium text-fg-heading"
            >
              Reopen ticket
            </Button>
          </div>
        ) : (
          <SupportReplyBar ticketId={ticket.id} />
        )}
      </div>
    </OrderCard>
  );
}
