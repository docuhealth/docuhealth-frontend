import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialog } from "@/components/dashboard/form-dialog";
import {
  type ReportKind,
  type SupportReport,
  useSendReport,
} from "@/features/patient/api/pending-support";
import {
  type ReportPrefill,
  SupportReportForm,
} from "@/features/patient/components/support-report-form";
import { SupportSentStep } from "@/features/patient/components/support-sent-step";
import { getErrorMessage } from "@/lib/api";

/**
 * "Send a message", "Report a problem", "Report incorrect health information" or "Report
 * unauthorised access" (by `kind`), then "Message sent!" / "Report sent!" with its reference and
 * a way to the report's page. TODO(api): sending is pending (`pending-support.ts`).
 */
export function SupportReportDialog({
  kind,
  prefill,
  open,
  onOpenChange,
}: {
  kind: ReportKind;
  prefill?: ReportPrefill;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Remounts on each open, so it starts fresh. */}
      {open && <ReportSteps kind={kind} prefill={prefill} onClose={() => onOpenChange(false)} />}
    </FormDialog>
  );
}

function ReportSteps({
  kind,
  prefill,
  onClose,
}: {
  kind: ReportKind;
  prefill?: ReportPrefill;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const send = useSendReport();
  const [sent, setSent] = useState<SupportReport | null>(null);

  if (sent) {
    return (
      <SupportSentStep
        report={sent}
        onView={() => {
          onClose();
          void navigate({ to: "/patient/help/reports/$reportId", params: { reportId: sent.id } });
        }}
      />
    );
  }
  return (
    <SupportReportForm
      kind={kind}
      prefill={prefill}
      pending={send.isPending}
      onSubmit={(report) =>
        send.mutate(report, {
          onSuccess: setSent,
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    />
  );
}
