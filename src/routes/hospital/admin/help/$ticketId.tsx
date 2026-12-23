import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ticketDetailQuery } from "@/features/hospital-admin/api/pending-support";
import { SupportTicketDetails } from "@/features/hospital-admin/components/support-ticket-details";

export const Route = createFileRoute("/hospital/admin/help/$ticketId")({
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(ticketDetailQuery(params.ticketId)),
  component: SupportTicketPage,
  errorComponent: TicketNotFound,
});

function SupportTicketPage() {
  const { ticketId } = Route.useParams();
  return <SupportTicketDetails ticketId={ticketId} />;
}

function TicketNotFound() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-6 py-16 text-center">
      <title>Ticket not found · DocuHealth</title>
      <h1 className="type-h4">We couldn’t find this ticket</h1>
      <p className="type-body-sm-regular text-fg-caption">The link may be wrong or out of date.</p>
      <Button asChild variant="outline" className="h-11 px-5">
        <Link to="/hospital/admin/help">Back to Help & Support</Link>
      </Button>
    </div>
  );
}
