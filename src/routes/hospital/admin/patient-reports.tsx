import { createFileRoute } from "@tanstack/react-router";
import { PatientReports } from "@/features/support-reports/components/patient-reports";

export const Route = createFileRoute("/hospital/admin/patient-reports")({
  component: PatientReportsPage,
});

function PatientReportsPage() {
  return (
    <>
      <title>Patient reports · DocuHealth</title>
      <PatientReports description="What patients say is wrong in the records your hospital holds." />
    </>
  );
}
