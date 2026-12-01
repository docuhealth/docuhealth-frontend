import { createFileRoute } from "@tanstack/react-router";
import { FacilityRecordsPage } from "@/features/patient/components/facility-records-page";
import { isFacilityRecordKind } from "@/features/patient/lib/facilities";

// A facility's lab results, prescriptions, imaging, or notes & reports; any other kind is a 404.
export const Route = createFileRoute("/patient/health/facilities/$facilityId/$kind")({
  params: {
    parse: ({ facilityId, kind }) => (isFacilityRecordKind(kind) ? { facilityId, kind } : false),
    stringify: ({ facilityId, kind }) => ({ facilityId, kind }),
  },
  component: Page,
});

function Page() {
  const { facilityId, kind } = Route.useParams();
  return <FacilityRecordsPage facilityId={facilityId} kind={kind} />;
}
