import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { DocumentsPage } from "@/features/patient/components/documents-page";

export const Route = createFileRoute("/patient/health/documents/")({
  validateSearch: z.object({ upload: z.boolean().optional().catch(undefined) }),
  component: Page,
});

function Page() {
  const { upload } = Route.useSearch();
  return <DocumentsPage upload={upload} />;
}
