import { BellRingingIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HomeScreenDialog } from "@/features/patient/components/home-screen-dialog";
import { usePush } from "@/features/patient/lib/use-push";

const DISMISSED_KEY = "docuhealth.push-prompt-dismissed";

const wasDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * On the patient's home: an invitation to turn notifications on, until they're on, can't be, or
 * "Not now" is pressed (then Settings → Notifications still has it). On an iPhone or iPad in a
 * browser tab it explains adding DocuHealth to the home screen instead, since Apple allows web
 * notifications only there.
 */
export function PushPromptCard() {
  const { state, busy, turnOn } = usePush();
  const [dismissed, setDismissed] = useState(wasDismissed);
  const [steps, setSteps] = useState(false);
  if (dismissed || (state !== "ask" && state !== "install")) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Storage blocked: it's hidden until the page reloads.
    }
    setDismissed(true);
  };

  return (
    <section
      aria-label="Notifications"
      className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4"
    >
      <span className="grid size-10 shrink-0 place-content-center rounded-md bg-brand-50 text-primary [&_svg]:size-5">
        <BellRingingIcon />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 className="type-heading-sm text-fg-heading">
          Get notified about results and appointments
        </h2>
        <p className="type-body-sm-regular text-fg-caption">
          {state === "install"
            ? "On iPhone and iPad, add DocuHealth to your home screen first. It takes a few seconds."
            : "We’ll let you know when a result is ready or an appointment changes."}
        </p>
      </div>
      <div className="flex items-center gap-2 max-sm:w-full">
        <Button variant="outline" onClick={dismiss} className="max-sm:flex-1">
          Not now
        </Button>
        {state === "install" ? (
          <Button onClick={() => setSteps(true)} className="max-sm:flex-1">
            Show me how
          </Button>
        ) : (
          <Button loading={busy} onClick={() => void turnOn()} className="max-sm:flex-1">
            Turn on
          </Button>
        )}
      </div>
      <HomeScreenDialog open={steps} onOpenChange={setSteps} />
    </section>
  );
}
