import { createFileRoute } from "@tanstack/react-router";
import { DocumentView } from "@/features/patient/components/document-view";

export const Route = createFileRoute("/patient/health/documents/$documentId")({
  component: Page,
});

function Page() {
  const { documentId } = Route.useParams();
  return <DocumentView documentId={documentId} />;
}
