import { GaugeIcon, HashIcon, PaperclipIcon, TagIcon } from "@phosphor-icons/react";
import { DetailRow, OrderCard } from "@/components/dashboard/order-card";
import { MailIcon, NoteIcon, UserIcon } from "@/components/hugeicons";
import {
  type SupportTicketDetail,
  ticketCategoryLabels,
  ticketUrgencyLabels,
} from "@/features/hospital-admin/api/pending-support";

/** What the hospital reported, as it was sent. */
export function SupportTicketInfo({ ticket }: { ticket: SupportTicketDetail }) {
  return (
    <OrderCard title="Ticket information" description="What you reported to DocuHealth.">
      <dl className="flex flex-col gap-6">
        <DetailRow icon={<HashIcon />} label="Ticket ID">
          #{ticket.id}
        </DetailRow>
        <DetailRow icon={<TagIcon />} label="Issue category">
          {ticketCategoryLabels[ticket.category]}
        </DetailRow>
        <DetailRow icon={<GaugeIcon />} label="Urgency">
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
            Your description
          </dt>
          <dd className="rounded-lg border bg-background px-4 py-3 type-body-sm-regular break-words whitespace-pre-wrap text-fg-heading">
            {ticket.description}
          </dd>
        </div>
      </dl>
    </OrderCard>
  );
}
