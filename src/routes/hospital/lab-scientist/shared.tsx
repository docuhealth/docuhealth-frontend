import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SharedWithMe } from "@/features/shared-records/components/shared-with-me";

export const Route = createFileRoute("/hospital/lab-scientist/shared")({
  validateSearch: z.object({ share: z.string().optional().catch(undefined) }),
  component: SharedPage,
});

function SharedPage() {
  const { share } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <>
      <title>Shared with me · DocuHealth</title>
      <SharedWithMe shareId={share} onOpen={(next) => void navigate({ search: { share: next } })} />
    </>
  );
}
