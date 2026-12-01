import { createFileRoute } from "@tanstack/react-router";
import { YourSharesPage } from "@/features/patient/components/your-shares-page";

export const Route = createFileRoute("/patient/sharing/shares/")({
  component: Page,
});

function Page() {
  return <YourSharesPage />;
}
