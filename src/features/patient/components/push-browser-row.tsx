import { BellRingingIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { HomeScreenSteps } from "@/features/patient/components/home-screen-steps";
import type { PushState } from "@/features/patient/lib/push";
import { usePush } from "@/features/patient/lib/use-push";

const lines: Record<Exclude<PushState, "off">, string> = {
  ask: "Get a notification on this browser when something happens in your care.",
  install: "On iPhone and iPad, notifications work once DocuHealth is on your home screen:",
  on: "Notifications are on for this browser.",
  blocked: "Notifications are blocked for this site in your browser's settings.",
  unsupported: "This browser can't show notifications. An iPhone or iPad needs iOS 16.4 or later.",
};

/**
 * "This browser": turning push notifications on here (the browser asks permission only when this
 * is pressed, never on load), or why they can't be. Hidden where push isn't set up.
 */
export function PushBrowserRow() {
  const { state, busy, turnOn } = usePush();
  if (!state || state === "off") return null;

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card px-4 py-3">
      <span className="grid size-9 shrink-0 place-content-center rounded-md bg-brand-50 text-primary [&_svg]:size-5">
        <BellRingingIcon />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="type-body-sm-medium text-fg-heading">This browser</p>
        <p className="type-caption text-fg-caption">{lines[state]}</p>
      </div>
      {state === "install" && (
        <div className="w-full">
          <HomeScreenSteps />
        </div>
      )}
      {state === "ask" && (
        <Button size="sm" loading={busy} onClick={() => void turnOn()} className="max-sm:h-9">
          Turn on
        </Button>
      )}
    </div>
  );
}
