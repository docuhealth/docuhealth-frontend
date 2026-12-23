import { createFileRoute } from "@tanstack/react-router";
import { PatientReports } from "@/features/support-reports/components/patient-reports";

export const Route = createFileRoute("/admin/support/patient-reports")({
  component: PatientReportsPage,
});

function PatientReportsPage() {
  return (
    <>
      <title>Patient reports · Support desk · DocuHealth</title>
      <PatientReports description="Access patients didn’t expect, missing payments, and mistakes in their personal details." />
    </>
  );
}
