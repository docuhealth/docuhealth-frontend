import { FlagIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { SupportReportDialog } from "@/features/patient/components/support-report-dialog";

/**
 * "Something not right? Report it", in red: opens "Report incorrect health information".
 * TODO(api): only what's on the timeline can be reported, so a vaccine can't be chosen for them.
 */
export function VaccineReportLink() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mx-auto flex items-center gap-1.5 type-caption-medium text-error-500 hover:underline"
      >
        <FlagIcon aria-hidden className="size-4" />
        Something not right? Report it
      </button>
      <SupportReportDialog kind="incorrect_information" open={open} onOpenChange={setOpen} />
    </>
  );
}
