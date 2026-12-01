import { createFileRoute } from "@tanstack/react-router";
import { ProfileHome } from "@/features/patient/components/profile-home";

export const Route = createFileRoute("/patient/")({
  component: Page,
});

function Page() {
  return <ProfileHome />;
}
