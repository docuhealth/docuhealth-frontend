import { FlagIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { SupportReportDialog } from "@/features/patient/components/support-report-dialog";

/**
 * "Don't recognise someone? Report it", in red: opens Help & support's "Report unauthorised
 * access", with the facility filled in when there is one.
 */
export function ShareReportLink({ facility }: { facility?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mx-auto flex items-center gap-1.5 type-caption-medium text-error-500 hover:underline"
      >
        <FlagIcon aria-hidden className="size-4" />
        Don’t recognise someone? Report it
      </button>
      <SupportReportDialog
        kind="unknown_access"
        prefill={facility ? { facility } : undefined}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
