import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ShareDetails } from "@/features/patient/components/share-details";

export const Route = createFileRoute("/patient/sharing/shares/$shareId")({
  // Opened from Access history ("Manage"), so back goes there; else back to Your shares.
  validateSearch: z.object({ from: z.enum(["access"]).optional().catch(undefined) }),
  component: Page,
});

function Page() {
  const { shareId } = Route.useParams();
  const { from } = Route.useSearch();
  return <ShareDetails shareId={shareId} from={from ?? "shares"} />;
}
