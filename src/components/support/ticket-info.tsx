import { GaugeIcon, HashIcon, PaperclipIcon, TagIcon } from "@phosphor-icons/react";
import { DetailRow, OrderCard } from "@/components/dashboard/order-card";
import { MailIcon, NoteIcon, UserIcon } from "@/components/hugeicons";
import {
  type TicketDetails,
  ticketCategoryLabels,
  ticketUrgencyLabels,
} from "@/lib/facility-tickets";

/** What the hospital reported, as it was sent; the labels are the reader's own. */
export function TicketInfo({
  ticket,
  description,
  urgencyLabel,
  descriptionLabel,
}: {
  ticket: TicketDetails;
  description: string;
  urgencyLabel: string;
  descriptionLabel: string;
}) {
  return (
    <OrderCard title="Ticket information" description={description}>
      <dl className="flex flex-col gap-6">
        <DetailRow icon={<HashIcon />} label="Ticket ID">
          #{ticket.id}
        </DetailRow>
        <DetailRow icon={<TagIcon />} label="Issue category">
          {ticketCategoryLabels[ticket.category]}
        </DetailRow>
        <DetailRow icon={<GaugeIcon />} label={urgencyLabel}>
          {ticketUrgencyLabels[ticket.urgency]}
        </DetailRow>
        <DetailRow icon={<UserIcon />} label="Submitted by">
          {ticket.submittedBy} · {ticket.submitterRole}
        </DetailRow>
        <DetailRow icon={<MailIcon />} label="Follow-up email">
          <span className="min-w-0 break-all">{ticket.followUpEmail}</span>
        </DetailRow>
        <DetailRow icon={<PaperclipIcon />} label="Attachment">
          <span className="min-w-0 break-all">{ticket.attachment?.name ?? "None"}</span>
        </DetailRow>
        <div className="flex flex-col gap-3">
          <dt className="flex items-center gap-2 type-body-sm-regular text-fg-caption">
            <NoteIcon className="size-4" />
            {descriptionLabel}
          </dt>
          <dd className="rounded-lg border bg-background px-4 py-3 type-body-sm-regular break-words whitespace-pre-wrap text-fg-heading">
            {ticket.description}
          </dd>
        </div>
      </dl>
    </OrderCard>
  );
}
