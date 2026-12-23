import { createFileRoute } from "@tanstack/react-router";
import { PatientReports } from "@/features/support-reports/components/patient-reports";

// The facility admin's (the sidebar shows it only to them).
export const Route = createFileRoute("/hospital/radiologist/patient-reports")({
  component: PatientReportsPage,
});

function PatientReportsPage() {
  return (
    <>
      <title>Patient reports · DocuHealth</title>
      <PatientReports description="What patients say is wrong in the records your radiology unit holds." />
    </>
  );
}
