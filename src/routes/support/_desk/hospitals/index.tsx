import { createFileRoute } from "@tanstack/react-router";
import { DeskHospitals } from "@/features/support-desk/components/desk-hospitals";

export const Route = createFileRoute("/support/_desk/hospitals/")({
  component: HospitalsPage,
});

function HospitalsPage() {
  return (
    <>
      <title>Hospitals · Support desk · DocuHealth</title>
      <DeskHospitals />
    </>
  );
}
