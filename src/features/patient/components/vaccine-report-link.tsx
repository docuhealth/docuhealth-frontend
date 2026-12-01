import { FlagIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReportPrefill } from "@/features/patient/components/support-report-form";
import { SupportReportDialog } from "@/features/patient/components/support-report-dialog";

/**
 * "Something not right? Report it", in red: opens "Report incorrect health information", with
 * the record (and its facility) filled in when given.
 */
export function VaccineReportLink({ prefill }: { prefill?: ReportPrefill }) {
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
      <SupportReportDialog kind="incorrect" prefill={prefill} open={open} onOpenChange={setOpen} />
    </>
  );
}
