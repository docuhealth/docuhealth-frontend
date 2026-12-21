import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { StaffMessagesPage } from "@/features/messaging/components/staff-messages-page";

export const Route = createFileRoute("/hospital/lab-scientist/messages")({
  // The open chat's id.
  validateSearch: z.object({ chat: z.string().optional().catch(undefined) }),
  component: Page,
});

function Page() {
  const { chat } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <StaffMessagesPage
      chatId={chat ?? null}
      onChat={(next) => void navigate({ search: next ? { chat: next } : {} })}
    />
  );
}
