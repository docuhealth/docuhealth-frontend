import { createFileRoute } from "@tanstack/react-router";
import { deskTicketQuery } from "@/features/support-desk/api/pending-desk";
import { DeskNotFound } from "@/features/support-desk/components/desk-not-found";
import { DeskTicketDetails } from "@/features/support-desk/components/desk-ticket-details";

export const Route = createFileRoute("/support/_desk/tickets/$ticketId")({
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(deskTicketQuery(params.ticketId)),
  component: TicketPage,
  errorComponent: () => <DeskNotFound what="ticket" />,
});

function TicketPage() {
  const { ticketId } = Route.useParams();
  // Another ticket starts with an empty reply box.
  return <DeskTicketDetails key={ticketId} ticketId={ticketId} />;
}
