import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { type SupportReport, supportReportsQuery } from "@/features/patient/api/pending-support";
import { PageHeading } from "@/features/patient/components/page-heading";
import { ReportAddInfoDialog } from "@/features/patient/components/report-add-info-dialog";
import { DetailRows, SectionLabel } from "@/features/patient/components/patient-ui";
import { ReportStatusTag } from "@/features/patient/components/report-status-tag";
import { ScanProgressSteps } from "@/features/patient/components/scan-progress-steps";
import { TicketScreen } from "@/features/patient/components/ticket-screen";
import {
  isProblemReport,
  isResolved,
  reportLine,
  reportRows,
  reportSteps,
  reportSummary,
} from "@/features/patient/lib/support";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";

/**
 * "Your report": what was reported, how far it's got, and what the patient told us. A message or
 * app problem (pending) can have more added while it's open; the rest are the API's
 * (`TicketScreen`). Reports go back to Report a problem; messages to Help & support.
 */
export function ReportDetails({ reportId }: { reportId: string }) {
  const { data, isError } = useOwnQuery(supportReportsQuery(), { reports: [] });
  const report = data?.reports.find((each) => each.id === reportId);
  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Your report"
        back={
          report && !isProblemReport(report)
            ? { to: "/patient/help", label: "Back to Help & support" }
            : { to: "/patient/help/report", label: "Back to Report a problem" }
        }
      />
      {!data && !isError ? (
        <ListSkeleton />
      ) : report ? (
        <ReportScreen report={report} />
      ) : (
        <TicketScreen id={reportId} />
      )}
    </div>
  );
}

function ReportScreen({ report }: { report: SupportReport }) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <header className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="type-title-sm text-fg-heading">{report.title}</h2>
          <ReportStatusTag status={reportSummary(report).status} />
        </div>
        <p className="type-caption text-fg-caption">{reportLine(report, "withTime")}</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Progress" className="flex flex-col gap-2">
          <SectionLabel>Progress</SectionLabel>
          <div className="rounded-xl border bg-card px-4 py-4">
            <ScanProgressSteps steps={reportSteps(report)} />
          </div>
        </section>
        <section aria-label="Your report" className="flex flex-col gap-2">
          <SectionLabel>Your report</SectionLabel>
          <DetailRows rows={reportRows(report)} />
          {!isResolved(report) && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdding(true)}
              className="mt-2 h-11 w-full border-primary type-body-sm-medium text-primary"
            >
              Add more information
            </Button>
          )}
        </section>
      </div>
      <ReportAddInfoDialog reportId={report.id} open={adding} onOpenChange={setAdding} />
    </>
  );
}
