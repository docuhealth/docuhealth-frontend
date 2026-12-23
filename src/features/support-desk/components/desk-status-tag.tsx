import { Tag } from "@/components/dashboard/tag";
import { deskStatusLabels } from "@/features/support-desk/lib/desk";
import { type TicketStatus, ticketTones } from "@/lib/facility-tickets";

/** Where a hospital's ticket stands, in a word. */
export function DeskStatusTag({ status }: { status: TicketStatus }) {
  return <Tag tone={ticketTones[status]}>{deskStatusLabels[status]}</Tag>;
}
