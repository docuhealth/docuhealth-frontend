import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { getPostLoginDestination, useAuthStore } from "@/stores/auth-store";

/**
 * hospital.<domain>/messages?chat=… — where a tapped "New message" push lands (the service worker
 * doesn't know the staff member's role): on to their dashboard's Messages, with the chat open.
 */
export const Route = createFileRoute("/hospital/messages")({
  validateSearch: z.object({ chat: z.string().optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    const { session } = useAuthStore.getState();
    if (!session) throw redirect({ to: "/hospital/login" });
    const home = getPostLoginDestination(session);
    const dashboards = [
      "/hospital/admin",
      "/hospital/doctor",
      "/hospital/lab-scientist",
      "/hospital/nurse",
      "/hospital/pharmacy",
      "/hospital/radiologist",
      "/hospital/receptionist",
    ] as const;
    const dashboard = dashboards.find((each) => each === home);
    if (!dashboard) throw redirect({ to: home });
    throw redirect({
      to: `${dashboard}/messages`,
      search: search.chat ? { chat: search.chat } : {},
    });
  },
});
