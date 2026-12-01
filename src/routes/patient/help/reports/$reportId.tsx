import { createFileRoute } from "@tanstack/react-router";
import { ReportDetails } from "@/features/patient/components/report-details";

export const Route = createFileRoute("/patient/help/reports/$reportId")({
  component: Page,
});

function Page() {
  const { reportId } = Route.useParams();
  return <ReportDetails reportId={reportId} />;
}
