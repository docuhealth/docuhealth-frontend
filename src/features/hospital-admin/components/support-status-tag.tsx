import { Tag } from "@/components/dashboard/tag";
import {
  type TicketStatus,
  ticketStatusLabels,
} from "@/features/hospital-admin/api/pending-support";
import { ticketTones } from "@/features/hospital-admin/lib/support";

/** Where a support ticket stands, in a word. */
export function SupportStatusTag({ status }: { status: TicketStatus }) {
  return <Tag tone={ticketTones[status]}>{ticketStatusLabels[status]}</Tag>;
}
