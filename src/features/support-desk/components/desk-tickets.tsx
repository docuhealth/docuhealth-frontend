import { DeskTicketCard } from "@/features/support-desk/components/desk-ticket-card";

/** Every hospital's tickets, searched and filtered. */
export function DeskTickets() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-0.5">
        <h1 className="type-h4">Tickets</h1>
        <p className="type-body-sm-regular text-fg-caption">
          Every request from hospitals, newest first.
        </p>
      </div>
      <DeskTicketCard name="tickets" />
    </div>
  );
}
