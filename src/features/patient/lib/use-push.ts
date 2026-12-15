import { useEffect, useState } from "react";
import { toast } from "sonner";
import { enablePush, pushConfigured, pushState, type PushState } from "@/features/patient/lib/push";
import { getErrorMessage } from "@/lib/api";

/**
 * Where push stands on this browser (null while it's being worked out, "off" where it isn't set
 * up), and turning it on: the browser asks permission only then, never on its own.
 */
export function usePush() {
  const [state, setState] = useState<PushState | null>(pushConfigured ? null : "off");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (pushConfigured) void pushState().then(setState);
  }, []);

  const turnOn = async () => {
    setBusy(true);
    try {
      const next = await enablePush();
      setState(next);
      if (next === "on") toast.success("Notifications are on for this browser.");
      if (next === "blocked") {
        toast.info("Notifications are blocked. You can allow them in your browser's settings.");
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return { state, busy, turnOn };
}
