import type { ScanOrder } from "@/features/radiologist/api/schemas";
import { ProgressSteps, type ProgressStep } from "@/components/dashboard/progress-steps";
import { AlertMarkIcon } from "@/components/hugeicons";
import { ScanStageTag } from "@/features/radiologist/components/status-tag";
import { formatDateCommaTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The order's steps so far and still to come. A completed order shows its report instead. */
function stepsFor(order: ScanOrder): ProgressStep[] {
  const received: ProgressStep = {
    title: "Request received",
    detail: `${formatDateCommaTime(new Date(order.requestedAt))} · ${order.requestedBy}`,
    state: "done",
  };
  const notUploaded = "Not uploaded yet";

  switch (order.stage) {
    case "pending":
      return [
        received,
        {
          title: "Waiting for you to accept",
          detail: "Accept to schedule the scan, or reject with a reason",
          state: "current",
        },
        { title: "Imaging done", detail: "After you accept", state: "upcoming" },
        { title: "Result uploaded", detail: notUploaded, state: "upcoming" },
      ];
    case "rejected":
      return [
        received,
        {
          title: "Request rejected",
          detail: order.rejection?.at
            ? `${formatDateCommaTime(new Date(order.rejection.at))} · by radiology`
            : "By radiology",
          state: "rejected",
        },
        { title: "Imaging done", detail: "Not started", state: "skipped" },
        { title: "Result uploaded", detail: notUploaded, state: "skipped" },
      ];
    default:
      return [
        received,
        {
          title: "Request accepted",
          detail: order.acceptedAt ? formatDateCommaTime(new Date(order.acceptedAt)) : "",
          state: "done",
        },
        {
          title: "Imaging in progress",
          detail: order.result ? "" : "Upload the report when it is ready",
          state: order.result ? "done" : "current",
        },
        {
          title: "Result uploaded",
          detail: order.result
            ? formatDateCommaTime(new Date(order.result.uploadedAt))
            : notUploaded,
          state: order.result ? "done" : "upcoming",
        },
        ...(order.review === "waiting"
          ? [
              {
                title: "Waiting for the doctor’s approval",
                detail: "The scan is completed once they approve the report",
                state: "current" as const,
              },
            ]
          : []),
      ];
  }
}

/** "Where this test is now": a timeline of the order's steps. */
export function ScanOrderProgress({ order, className }: { order: ScanOrder; className?: string }) {
  const steps = stepsFor(order);
  // The current step takes the stage's color: amber while waiting on you, blue once under way.
  const current = order.stage === "pending" ? "warning" : "info";

  return (
    <section
      aria-labelledby="scan-order-progress"
      className={cn("flex flex-col gap-6 rounded-xl border bg-card p-4 sm:p-5", className)}
    >
      <header className="flex items-start justify-between gap-3 border-b pb-4">
        <div className="flex flex-col gap-0.5">
          <h2 id="scan-order-progress" className="type-body-sm-tight-semibold text-fg-heading">
            Progress
          </h2>
          <p className="type-body-sm-regular text-fg-caption">Where this test is now.</p>
        </div>
        <ScanStageTag order={order} />
      </header>

      <ProgressSteps steps={steps} tone={current} />
    </section>
  );
}

/** Why the order was turned down, or its report sent back, in red under its progress. */
export function RejectionReason({
  title = "Reason for rejection",
  reason,
}: {
  title?: string;
  reason: string;
}) {
  return (
    <section
      aria-labelledby="rejection-reason"
      className="flex flex-col gap-3 rounded-xl border border-error-100 bg-error-100/60 p-4 sm:p-5"
    >
      <h2 id="rejection-reason" className="flex items-center gap-2 type-label text-error-700">
        <span
          aria-hidden
          className="grid size-5 place-content-center rounded-full bg-error-700 text-white"
        >
          <AlertMarkIcon className="size-3.5" />
        </span>
        {title}
      </h2>
      <p className="type-body-sm-regular text-error-700">{reason}</p>
    </section>
  );
}
