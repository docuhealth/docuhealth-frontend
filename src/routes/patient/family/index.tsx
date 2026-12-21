import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { FamilyPage } from "@/features/patient/components/family-page";

export const Route = createFileRoute("/patient/family/")({
  // `grant`: a grant to open on arrival (from its notification).
  validateSearch: z.object({ grant: z.string().optional().catch(undefined) }),
  component: Page,
});

function Page() {
  const { grant } = Route.useSearch();
  return <FamilyPage openGrant={grant} />;
}
