import { createFileRoute } from "@tanstack/react-router";
import { FacilityDetails } from "@/features/patient/components/facility-details";

export const Route = createFileRoute("/patient/health/facilities/$facilityId/")({
  component: Page,
});

function Page() {
  const { facilityId } = Route.useParams();
  return <FacilityDetails facilityId={facilityId} />;
}
