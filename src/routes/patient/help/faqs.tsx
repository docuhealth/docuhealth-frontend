import { createFileRoute } from "@tanstack/react-router";
import { FaqsPage } from "@/features/patient/components/faqs-page";

export const Route = createFileRoute("/patient/help/faqs")({
  component: Page,
});

function Page() {
  return <FaqsPage />;
}
