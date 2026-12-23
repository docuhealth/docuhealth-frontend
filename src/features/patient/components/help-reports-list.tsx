import {
  BugIcon,
  ChatTextIcon,
  FileTextIcon,
  type Icon as IconType,
  ReceiptIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { RecordList } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { ReportStatusTag } from "@/features/patient/components/report-status-tag";
import { reportLine, type ReportSummary } from "@/features/patient/lib/support";

const icons: Record<ReportSummary["kind"], IconType> = {
  incorrect_information: FileTextIcon,
  unknown_access: ShieldCheckIcon,
  payment_not_showing: ReceiptIcon,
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
  isError,
  short,
}: {
  label: string;
  /** Undefined until they're read. */
  reports: ReportSummary[] | undefined;
  isError: boolean;
  short?: boolean;
}) {
  if (!reports && !isError) return <ListSkeleton />;
  if (!reports?.length) {
    return (
      <p className="rounded-xl border bg-card px-4 py-6 text-center type-body-sm-regular text-fg-caption">
        {isError
          ? "We couldn’t load your reports. Try again in a moment."
          : "Nothing reported yet. Messages and reports you send show here."}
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
            tone={report.open ? "warning" : "success"}
            title={report.title}
            detail={reportLine(report, short ? "short" : "day")}
            status={<ReportStatusTag status={report.status} />}
            to="/patient/help/reports/$reportId"
            params={{ reportId: report.id }}
          />
        );
      })}
    </RecordList>
  );
}
