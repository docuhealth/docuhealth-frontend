import { ProgressSteps, type ProgressStep } from "@/components/dashboard/progress-steps";
import { AlertMarkIcon } from "@/components/hugeicons";
import type { TestOrder } from "@/features/lab-scientist/api/schemas";
import { TestStageTag } from "@/features/lab-scientist/components/status-tag";
import { formatDateCommaTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The order's steps so far and still to come. A completed order shows its results instead. */
function stepsFor(order: TestOrder): ProgressStep[] {
  const received: ProgressStep = {
    title: "Request received",
    detail: `${formatDateCommaTime(new Date(order.requestedAt))} · ${order.requestedBy}`,
    state: "done",
  };
  const collected = order.sampleCollectedAt ? new Date(order.sampleCollectedAt) : null;
  // Some of an order's tests can have results before the rest: it's done when they all do.
  const result = order.stage === "completed" ? order.result : null;
  const notUploaded = "Not uploaded yet";
  const testing = "The lab is working on this sample";

  switch (order.stage) {
    case "pending":
      return [
        received,
        {
          title: "Waiting for you to accept",
          detail: "Accept to start, or reject with a reason",
          state: "current",
        },
        { title: "Sample collected", detail: "After you accept", state: "upcoming" },
        { title: "Testing in progress", detail: testing, state: "upcoming" },
        { title: "Result uploaded", detail: notUploaded, state: "upcoming" },
      ];
    case "rejected":
      return [
        received,
        {
          title: "Request rejected",
          detail: order.rejection?.at
            ? `${formatDateCommaTime(new Date(order.rejection.at))} · by the lab`
            : "By the lab",
          state: "rejected",
        },
        { title: "Sample collected", detail: "No sample was collected", state: "skipped" },
        { title: "Result uploaded", detail: notUploaded, state: "skipped" },
      ];
    default:
      return [
        received,
        collected
          ? { title: "Sample collected", detail: formatDateCommaTime(collected), state: "done" }
          : {
              title: "Sample collected",
              detail: "Log the sample collection when it’s taken",
              state: "current",
            },
        {
          title: "Testing in progress",
          detail: testing,
          state: result ? "done" : collected ? "current" : "upcoming",
        },
        {
          title: "Result uploaded",
          detail: result ? formatDateCommaTime(new Date(result.uploadedAt)) : notUploaded,
          state: result ? "done" : "upcoming",
        },
      ];
  }
}

/** "Where this test is now": a timeline of the order's steps. */
export function TestOrderProgress({ order, className }: { order: TestOrder; className?: string }) {
  const steps = stepsFor(order);
  // The current step takes the stage's color: amber while waiting on you, blue once under way.
  const current = order.stage === "pending" ? "warning" : "info";

  return (
    <section
      aria-labelledby="test-order-progress"
      className={cn("flex flex-col gap-6 rounded-xl border bg-card p-4 sm:p-5", className)}
    >
      <header className="flex items-start justify-between gap-3 border-b pb-4">
        <div className="flex flex-col gap-0.5">
          <h2 id="test-order-progress" className="type-body-sm-tight-semibold text-fg-heading">
            Progress
          </h2>
          <p className="type-body-sm-regular text-fg-caption">Where this test is now.</p>
        </div>
        <TestStageTag stage={order.stage} />
      </header>

      <ProgressSteps steps={steps} tone={current} />
    </section>
  );
}

/** Why the order was turned down, in red. */
export function RejectionReason({ reason }: { reason: string }) {
  return (
    <section
      aria-labelledby="rejection-reason"
      className="flex flex-col gap-3 rounded-xl border border-error-100 bg-error-100/60 p-4"
    >
      <h2 id="rejection-reason" className="flex items-center gap-2 type-label text-error-700">
        <span
          aria-hidden
          className="grid size-5 place-content-center rounded-full bg-error-700 text-white"
        >
          <AlertMarkIcon className="size-3.5" />
        </span>
        Reason for rejection
      </h2>
      <p className="type-body-sm-regular text-error-700">{reason}</p>
    </section>
  );
}
