import { BugIcon, EyeIcon, FlagIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { type ReportKind, supportReportsQuery } from "@/features/patient/api/pending-support";
import { HelpReportsList } from "@/features/patient/components/help-reports-list";
import { PageHeading } from "@/features/patient/components/page-heading";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { RelatedRow } from "@/features/patient/components/related-row";
import { SupportReportDialog } from "@/features/patient/components/support-report-dialog";
import { isProblemReport } from "@/features/patient/lib/support";

/** The kinds of report this page opens. */
export type ProblemKind = Exclude<ReportKind, "message">;

/**
 * Report a problem: an app issue, wrong information in the record, or access the patient didn't
 * expect, and every report sent so far. `opened` is the report dialog showing (the route keeps it
 * in the URL, so other pages can link straight to one); `accessId` picks the access to report.
 * TODO(api): reports are pending (`pending-support.ts`).
 */
export function ReportProblemPage({
  opened,
  accessId,
  onOpen,
}: {
  opened: ProblemKind | null;
  accessId?: string;
  onOpen: (kind: ProblemKind | null) => void;
}) {
  const { data, isError } = useQuery(supportReportsQuery());
  const reports = (data?.reports ?? []).filter(isProblemReport);
  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title="Report a problem"
        back={{ to: "/patient/help", label: "Back to Help & support" }}
      />
      <p className="type-body-sm-regular text-fg-body">
        Tell us what’s wrong and we’ll look into it. You can follow every report here.
      </p>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section className="flex flex-col gap-2">
          <SectionLabel>What’s the problem?</SectionLabel>
          <RecordList label="What’s the problem?">
            <RelatedRow
              icon={<BugIcon />}
              title="Something isn’t working"
              detail="The app crashes, freezes or shows an error"
              onClick={() => onOpen("problem")}
            />
            <RelatedRow
              icon={<FlagIcon />}
              title="Wrong information in my record"
              detail="A result, medicine or detail that isn’t right"
              onClick={() => onOpen("incorrect")}
            />
            <RelatedRow
              icon={<EyeIcon />}
              tone="error"
              title="Someone accessed my record"
              detail="Access you didn’t expect or approve"
              onClick={() => onOpen("access")}
            />
          </RecordList>
        </section>
        <section className="flex flex-col gap-2">
          <SectionLabel>Report history</SectionLabel>
          {!data && !isError ? (
            <ListSkeleton />
          ) : (
            <HelpReportsList label="Report history" reports={reports} short />
          )}
        </section>
      </div>
      <SupportReportDialog
        kind={opened ?? "problem"}
        prefill={accessId ? { accessId } : undefined}
        open={opened !== null}
        onOpenChange={(open) => !open && onOpen(null)}
      />
    </div>
  );
}
