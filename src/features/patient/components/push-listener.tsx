import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { env } from "@/env";
import { notificationKeys, sendMockPush } from "@/features/patient/api/notifications";
import {
  forgetPushDevice,
  listenForPushes,
  type PushMessage,
  syncPushDevice,
} from "@/features/patient/lib/push";
import { beforeLogOut } from "@/lib/before-log-out";
import { messagingKeys } from "@/features/messaging/api/messaging";

declare global {
  interface Window {
    /** Dev with mocks only: a stand-in push, e.g. `docuhealthPush("lab_result_ready")`. */
    docuhealthPush?: (event?: string) => Promise<void>;
  }
}

/**
 * While a patient is signed in: registers this browser for pushes on every visit (when
 * notifications are allowed), stops them before logging out, and shows a push that arrives while
 * the tab is open (the browser draws none then) as a toast with "View". The same push can arrive
 * twice: each shows once, by its `notification_id`. A chat's "New message" push fetches the
 * chats instead, with no toast when that chat is already open.
 */
export function PushListener() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const seen = useRef(new Set<string>());

  useEffect(() => {
    // The inbox is the source of truth: a missed push still shows there.
    void syncPushDevice().catch(() => undefined);
    const stopForgetting = beforeLogOut(forgetPushDevice);

    const show = (push: PushMessage) => {
      if (push.notificationId) {
        if (seen.current.has(push.notificationId)) return;
        seen.current.add(push.notificationId);
      }
      // A chat's wake-up push carries no text: fetch what's new, and say so unless it's open.
      if (push.type === "conversation") {
        void queryClient.invalidateQueries({ queryKey: messagingKeys.all("patient") });
        const open = new URLSearchParams(window.location.search).get("chat") === push.id;
        if (open && window.location.pathname.endsWith("/messages")) return;
      } else {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      }
      toast(push.title, {
        action: {
          label: "View",
          onClick: () =>
            void navigate({
              to: "/patient/notifications/open",
              search: { type: push.type, id: push.id, notification: push.notificationId },
            }),
        },
      });
    };

    const stopListening = listenForPushes(show);

    if (import.meta.env.DEV && env.VITE_ENABLE_MOCKS) {
      window.docuhealthPush = async (event = "lab_result_ready") => show(await sendMockPush(event));
    }

    return () => {
      stopListening();
      stopForgetting();
      delete window.docuhealthPush;
    };
  }, [queryClient, navigate]);

  return null;
}
