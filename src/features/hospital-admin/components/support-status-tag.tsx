import { Tag } from "@/components/dashboard/tag";
import { ticketStatusLabels } from "@/features/hospital-admin/api/pending-support";
import { type TicketStatus, ticketTones } from "@/lib/facility-tickets";

/** Where a support ticket stands, in a word. */
export function SupportStatusTag({ status }: { status: TicketStatus }) {
  return <Tag tone={ticketTones[status]}>{ticketStatusLabels[status]}</Tag>;
}
