import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialog } from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { type ReportKind, useSendReport } from "@/features/patient/api/pending-support";
import { alreadyReported, useFileTicket } from "@/features/patient/api/support-tickets";
import { SupportNote } from "@/features/patient/components/support-note";
import { SupportReportForm } from "@/features/patient/components/support-report-form";
import { SupportSentStep } from "@/features/patient/components/support-sent-step";
import { TicketForm, type TicketPrefill } from "@/features/patient/components/ticket-form";
import type { ReportSummary } from "@/features/patient/lib/support";
import { getErrorMessage } from "@/lib/api";
import type { TicketKind } from "@/lib/support-tickets";

type Props = {
  kind: ReportKind | TicketKind;
  prefill?: TicketPrefill;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const isPendingKind = (kind: Props["kind"]): kind is ReportKind =>
  kind === "message" || kind === "problem";

/**
 * A message to support, an app problem, or a report about the record or a payment (by `kind`),
 * then "Message sent!" / "Report sent!" with its reference and a way to the report's page.
 */
export function SupportReportDialog({ kind, prefill, open, onOpenChange }: Props) {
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
}: Pick<Props, "kind" | "prefill"> & { onClose: () => void }) {
  const navigate = useNavigate();
  const send = useSendReport();
  const file = useFileTicket();
  const [sent, setSent] = useState<Pick<ReportSummary, "id" | "kind" | "reference"> | null>(null);
  const already = alreadyReported(file.error);

  const view = (reportId: string) => {
    onClose();
    void navigate({ to: "/patient/help/reports/$reportId", params: { reportId } });
  };

  if (sent) return <SupportSentStep report={sent} onView={() => view(sent.id)} />;
  if (isPendingKind(kind)) {
    return (
      <SupportReportForm
        kind={kind}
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
  return (
    <TicketForm
      kind={kind}
      prefill={prefill}
      pending={file.isPending}
      problem={
        already && (
          <SupportNote>
            You’ve already reported this: {already.reference} is still open.{" "}
            <Button
              type="button"
              variant="link"
              onClick={() => view(already.id)}
              className="h-auto p-0 type-caption-medium"
            >
              View report
            </Button>
          </SupportNote>
        )
      }
      onSubmit={(ticket) =>
        file.mutate(ticket, {
          onSuccess: setSent,
          onError: (error) => {
            if (!alreadyReported(error)) toast.error(getErrorMessage(error));
          },
        })
      }
    />
  );
}
