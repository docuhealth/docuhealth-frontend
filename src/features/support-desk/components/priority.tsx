import { priorityColors } from "@/features/support-desk/lib/desk";
import { type TicketUrgency, ticketUrgencyLabels } from "@/lib/facility-tickets";
import { cn } from "@/lib/utils";

/** How urgent the hospital says a ticket is, led by a dot in its color; `tinted` colors the word too. */
export function Priority({ urgency, tinted }: { urgency: TicketUrgency; tinted?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap",
        tinted && priorityColors[urgency],
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 shrink-0 rounded-full bg-current", priorityColors[urgency])}
      />
      {ticketUrgencyLabels[urgency]}
    </span>
  );
}
