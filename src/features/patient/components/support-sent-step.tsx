import { CheckIcon, XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { reportCopy, type ReportSummary } from "@/features/patient/lib/support";
import { ticketCopy } from "@/features/patient/lib/tickets";

/** "Message sent!" (or "Report sent!"): what happens next and the reference to quote. */
export function SupportSentStep({
  report,
  onView,
}: {
  report: Pick<ReportSummary, "kind" | "reference">;
  onView: () => void;
}) {
  const { kind } = report;
  const copy =
    kind === "message" || kind === "problem"
      ? reportCopy[kind]
      : { sent: "Report sent!", sentDetail: ticketCopy[kind].sentDetail };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="relative flex flex-col items-center gap-3 px-6 pt-6 text-center">
        <DialogClose asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="absolute top-5 right-6 rounded-full bg-line hover:bg-divider"
          >
            <XIcon className="size-4" />
            <span className="sr-only">Close</span>
          </Button>
        </DialogClose>
        <span className="grid size-16 place-content-center rounded-full bg-success-100">
          <span className="grid size-11 place-content-center rounded-full bg-success-500 text-white">
            <CheckIcon weight="bold" className="size-6" />
          </span>
        </span>
        <DialogTitle className="type-h4 text-fg-heading">{copy.sent}</DialogTitle>
        <DialogDescription className="max-w-96 type-body-sm-regular text-fg-caption">
          {copy.sentDetail}
        </DialogDescription>
      </header>

      <div className="px-6 py-5">
        <div className="flex flex-col items-center gap-1 rounded-xl border bg-surface px-4 py-4">
          <p className="type-caption-medium tracking-wide text-fg-caption uppercase">
            Your reference ID
          </p>
          <p className="type-h3 text-fg-heading">{report.reference}</p>
        </div>
      </div>

      <footer className="flex gap-3 px-6 pb-6 *:h-11 *:flex-1">
        <Button type="button" variant="outline" onClick={onView} className="type-heading-sm">
          View report
        </Button>
        <DialogClose asChild>
          <Button type="button" className="type-heading-sm">
            Done
          </Button>
        </DialogClose>
      </footer>
    </div>
  );
}
