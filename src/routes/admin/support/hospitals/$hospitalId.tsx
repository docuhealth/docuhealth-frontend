import { createFileRoute } from "@tanstack/react-router";
import { deskHospitalQuery } from "@/features/support-desk/api/pending-desk";
import { DeskHospitalTickets } from "@/features/support-desk/components/desk-hospital-tickets";
import { DeskNotFound } from "@/features/support-desk/components/desk-not-found";

export const Route = createFileRoute("/admin/support/hospitals/$hospitalId")({
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(deskHospitalQuery(params.hospitalId)),
  component: HospitalPage,
  errorComponent: () => <DeskNotFound what="hospital" />,
});

function HospitalPage() {
  const { hospitalId } = Route.useParams();
  return <DeskHospitalTickets hospitalId={hospitalId} />;
}
