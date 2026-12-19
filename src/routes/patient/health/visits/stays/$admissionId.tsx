import { createFileRoute } from "@tanstack/react-router";
import { VisitRecordsPage } from "@/features/patient/components/visit-records-page";

export const Route = createFileRoute("/patient/health/visits/stays/$admissionId")({
  component: Page,
});

function Page() {
  const { admissionId } = Route.useParams();
  return <VisitRecordsPage kind="admission" id={admissionId} />;
}
