import type { ReactNode } from "react";
import { CancelIcon, TickIcon } from "@/components/hugeicons";
import { cn } from "@/lib/utils";

type StepState = "done" | "current" | "rejected" | "upcoming" | "skipped";

export type ProgressStep = { title: string; detail: string; state: StepState };

const stateLabels = {
  done: "Done",
  current: "Current step",
  rejected: "Rejected",
  upcoming: "Not yet",
  skipped: "Skipped",
} as const satisfies Record<StepState, string>;

/**
 * A timeline of something's steps so far and still to come (a scan or test order, a support
 * ticket). `tone` colors the current step: amber or blue.
 */
export function ProgressSteps({
  steps,
  tone,
}: {
  steps: ProgressStep[];
  tone: "warning" | "info";
}) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-4 pb-8 last:pb-0">
          {index < steps.length - 1 && (
            <span
              aria-hidden
              className={cn(
                "absolute top-9 bottom-1 left-3.5 w-0.5 -translate-x-1/2 rounded-full",
                step.state === "done" ? "bg-success-500" : "bg-divider",
              )}
            />
          )}
          <StepMarker state={step.state} tone={tone} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p
              className={cn(
                "type-body-sm-tight-semibold",
                step.state === "skipped" ? "text-fg-caption" : "text-fg-heading",
              )}
            >
              {step.title}
              <span className="sr-only">, {stateLabels[step.state]}</span>
            </p>
            {step.detail && (
              <p
                className={cn(
                  "type-body-sm-regular text-fg-caption",
                  step.state === "skipped" && "opacity-60",
                )}
              >
                {step.detail}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function StepMarker({ state, tone }: { state: StepState; tone: "warning" | "info" }) {
  let marker: ReactNode;
  switch (state) {
    case "done":
      marker = (
        <span className="grid size-7 place-content-center rounded-full bg-success-500 text-white">
          <TickIcon className="size-4" strokeWidth={2.5} />
        </span>
      );
      break;
    case "rejected":
      marker = (
        <span className="grid size-7 place-content-center rounded-full bg-error-500 text-white">
          <CancelIcon className="size-4" strokeWidth={2.5} />
        </span>
      );
      break;
    case "current":
      marker = (
        <span
          className={cn(
            "grid size-7 place-content-center rounded-full border-2",
            tone === "warning" ? "border-warning-500" : "border-info-500",
          )}
        >
          <span
            className={cn(
              "size-3 rounded-full",
              tone === "warning" ? "bg-warning-500" : "bg-info-500",
            )}
          />
        </span>
      );
      break;
    default:
      marker = <span className="block size-7 rounded-full border-2 border-dashed border-divider" />;
  }
  return (
    <span aria-hidden className="block shrink-0">
      {marker}
    </span>
  );
}
