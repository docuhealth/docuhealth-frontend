import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { messagingKeys } from "@/features/messaging/api/messaging";
import {
  forgetPushDevice,
  listenForPushes,
  type PushMessage,
  syncPushDevice,
} from "@/features/patient/lib/push";
import { beforeLogOut } from "@/lib/before-log-out";

/**
 * While a staff member is signed in: registers this browser for chat alerts on every visit (once
 * they've allowed notifications), and removes it before logging out, so the next person on a
 * shared computer doesn't get them. A "New message" push carries no text: the chats are fetched,
 * and a toast offers the chat unless it's already open.
 */
export function StaffPushListener() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    void syncPushDevice().catch(() => undefined);
    const stopForgetting = beforeLogOut(forgetPushDevice);
    const stopListening = listenForPushes((push: PushMessage) => {
      if (push.type !== "conversation") return;
      void queryClient.invalidateQueries({ queryKey: messagingKeys.all("staff") });
      const open = new URLSearchParams(window.location.search).get("chat") === push.id;
      if (open && window.location.pathname.endsWith("/messages")) return;
      toast(push.title || "New message", {
        action: {
          label: "View",
          onClick: () => void navigate({ to: "/hospital/messages", search: { chat: push.id } }),
        },
      });
    });
    return () => {
      stopListening();
      stopForgetting();
    };
  }, [queryClient, navigate]);

  return null;
}
