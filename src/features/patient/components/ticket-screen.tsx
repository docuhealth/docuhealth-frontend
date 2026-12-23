import { ArrowUUpLeftIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { PrivateFileList } from "@/components/private-file-list";
import { Button } from "@/components/ui/button";
import { DialogDescription } from "@/components/ui/dialog";
import { myTicketQuery, useWithdrawTicket } from "@/features/patient/api/support-tickets";
import { DetailRows, SectionLabel } from "@/features/patient/components/patient-ui";
import { ReportMissing } from "@/features/patient/components/report-missing";
import { ReportStatusTag } from "@/features/patient/components/report-status-tag";
import { ScanProgressSteps } from "@/features/patient/components/scan-progress-steps";
import { isOther } from "@/features/patient/lib/profiles";
import { reportLine, ticketTag } from "@/features/patient/lib/support";
import { ticketRows, ticketSteps } from "@/features/patient/lib/tickets";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";
import { getErrorMessage } from "@/lib/api";
import { isTicketOpen, type TicketDetail, ticketTitle } from "@/lib/support-tickets";

/**
 * A report to a facility or DocuHealth: how far it's got, what they answered, what the patient
 * told them, and Withdraw while it's open.
 */
export function TicketScreen({ id }: { id: string }) {
  const { data: ticket, isError, refetch } = useQuery(myTicketQuery(id));
  if (!ticket) return isError ? <ReportMissing /> : <ListSkeleton />;
  return (
    <>
      <header className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="type-title-sm text-fg-heading">{ticketTitle(ticket)}</h2>
          <ReportStatusTag status={ticketTag(ticket.status)} />
        </div>
        <p className="type-caption text-fg-caption">{reportLine(ticket, "withTime")}</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-6">
          {ticket.resolutionNote && (
            <section aria-label="Answer" className="flex flex-col gap-2">
              <SectionLabel>Their answer</SectionLabel>
              <p className="rounded-xl border bg-card px-4 py-4 type-body-sm-regular whitespace-pre-line text-fg-heading">
                {ticket.resolutionNote}
              </p>
            </section>
          )}
          <section aria-label="Progress" className="flex flex-col gap-2">
            <SectionLabel>Progress</SectionLabel>
            <div className="rounded-xl border bg-card px-4 py-4">
              <ScanProgressSteps steps={ticketSteps(ticket)} />
            </div>
          </section>
        </div>
        <section aria-label="Your report" className="flex flex-col gap-2">
          <SectionLabel>Your report</SectionLabel>
          <DetailRows rows={ticketRows(ticket)} />
          {ticket.attachments.length > 0 && (
            <div className="rounded-xl border bg-card px-4 py-3">
              <PrivateFileList files={ticket.attachments} onRetry={() => void refetch()} />
            </div>
          )}
          <Withdraw ticket={ticket} />
        </section>
      </div>
    </>
  );
}

function Withdraw({ ticket }: { ticket: TicketDetail }) {
  const [asking, setAsking] = useState(false);
  const withdraw = useWithdrawTicket(ticket.id);
  const viewed = useViewedPerson();
  // A proxy may only withdraw a record report they sent themselves. TODO(api): it doesn't say
  // who sent it, so a proxy isn't offered this on any.
  const mayNot =
    isOther(viewed) &&
    viewed.kind === "proxy" &&
    ticket.kind === "incorrect_information" &&
    !ticket.aboutProfile;
  if (!isTicketOpen(ticket.status) || mayNot) return null;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setAsking(true)}
        className="mt-2 h-11 w-full bg-card type-body-sm-medium text-fg-heading"
      >
        Withdraw report
      </Button>
      {asking && (
        <ConfirmDialog
          tone="danger"
          icon={<ArrowUUpLeftIcon />}
          title="Withdraw this report?"
          confirmLabel="Withdraw"
          pending={withdraw.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            withdraw.mutate(undefined, {
              onSuccess: () => toast.success(`${ticket.reference} is withdrawn.`),
              onError: (error) => toast.error(getErrorMessage(error)),
              onSettled: () => setAsking(false),
            })
          }
        >
          <DialogDescription className="type-body-sm-regular text-fg-body">
            They’ll stop looking into it. You can report it again later.
          </DialogDescription>
        </ConfirmDialog>
      )}
    </>
  );
}
