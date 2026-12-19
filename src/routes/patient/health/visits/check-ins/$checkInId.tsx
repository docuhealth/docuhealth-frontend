import { createFileRoute } from "@tanstack/react-router";
import { VisitRecordsPage } from "@/features/patient/components/visit-records-page";

export const Route = createFileRoute("/patient/health/visits/check-ins/$checkInId")({
  component: Page,
});

function Page() {
  const { checkInId } = Route.useParams();
  return <VisitRecordsPage kind="check-in" id={checkInId} />;
}
