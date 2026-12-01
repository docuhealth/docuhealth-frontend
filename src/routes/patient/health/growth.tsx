import { createFileRoute } from "@tanstack/react-router";
import { GrowthPage } from "@/features/patient/components/growth-page";

export const Route = createFileRoute("/patient/health/growth")({
  component: Page,
});

function Page() {
  return <GrowthPage />;
}
