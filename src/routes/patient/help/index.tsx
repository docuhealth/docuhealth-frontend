import { createFileRoute } from "@tanstack/react-router";
import { HelpPage } from "@/features/patient/components/help-page";

export const Route = createFileRoute("/patient/help/")({
  component: Page,
});

function Page() {
  return <HelpPage />;
}
