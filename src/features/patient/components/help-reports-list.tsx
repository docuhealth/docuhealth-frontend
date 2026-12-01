import { BugIcon, ChatTextIcon, FileTextIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import type { ReportKind, SupportReport } from "@/features/patient/api/pending-support";
import { RecordList } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { ReportStatusTag } from "@/features/patient/components/report-status-tag";
import { isResolved, reportLine } from "@/features/patient/lib/support";

const icons: Record<ReportKind, typeof FileTextIcon> = {
  incorrect: FileTextIcon,
  access: ShieldCheckIcon,
  message: ChatTextIcon,
  problem: BugIcon,
};

/**
 * "Your reports" / "Report history": each one's title, reference and status, opening its page.
 * `short` leaves the year off the date ("Sent 2 Nov") and the icons out, as Report a problem does.
 */
export function HelpReportsList({
  label,
  reports,
  short,
}: {
  label: string;
  reports: SupportReport[];
  short?: boolean;
}) {
  if (reports.length === 0) {
    return (
      <p className="rounded-xl border bg-card px-4 py-6 text-center type-body-sm-regular text-fg-caption">
        Nothing reported yet. Messages and reports you send show here.
      </p>
    );
  }
  return (
    <RecordList label={label}>
      {reports.map((report) => {
        const Icon = icons[report.kind];
        return (
          <RelatedRow
            key={report.id}
            icon={short ? undefined : <Icon />}
            tone={isResolved(report) ? "success" : "warning"}
            title={report.title}
            detail={reportLine(report, short ? "short" : "day")}
            status={<ReportStatusTag report={report} />}
            to="/patient/help/reports/$reportId"
            params={{ reportId: report.id }}
          />
        );
      })}
    </RecordList>
  );
}
