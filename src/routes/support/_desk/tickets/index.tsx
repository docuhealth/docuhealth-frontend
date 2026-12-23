import { createFileRoute } from "@tanstack/react-router";
import { DeskTickets } from "@/features/support-desk/components/desk-tickets";

export const Route = createFileRoute("/support/_desk/tickets/")({
  component: TicketsPage,
});

function TicketsPage() {
  return (
    <>
      <title>Tickets · Support desk · DocuHealth</title>
      <DeskTickets />
    </>
  );
}
