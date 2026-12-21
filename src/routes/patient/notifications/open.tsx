import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ConversationOpen } from "@/features/messaging/components/conversation-open";
import { NotificationOpen } from "@/features/patient/components/notification-open";

// Opened from the inbox, and by the push service worker (public/firebase-messaging-sw.js) when a
// push is tapped: the push's `type`, `id` and `notification_id`.
export const Route = createFileRoute("/patient/notifications/open")({
  validateSearch: z.object({
    type: z.string().catch(""),
    id: z.string().catch(""),
    notification: z.string().catch(""),
  }),
  component: Page,
});

function Page() {
  const { type, id, notification } = Route.useSearch();
  // A "New message" push: its chat, under the patient it's about.
  if (type === "conversation" && id) return <ConversationOpen id={id} />;
  return <NotificationOpen type={type} id={id} notification={notification} />;
}
