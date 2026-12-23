import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Tag } from "@/components/dashboard/tag";
import { PrivateFileList } from "@/components/private-file-list";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  type PatientReport,
  type PatientReportDetail,
  patientReportQuery,
  useAnswerReport,
} from "@/features/support-reports/api/reports";
import { ResolveReportDialog } from "@/features/support-reports/components/resolve-report-dialog";
import { getErrorMessage } from "@/lib/api";
import { formatDateCommaTime } from "@/lib/format";
import {
  problemLabel,
  ticketStatusLabels,
  ticketStatusTones,
  ticketTitle,
} from "@/lib/support-tickets";

/** One patient's report in the queue; opening it reads what they told us and how to answer. */
export function PatientReportItem({ report }: { report: PatientReport }) {
  return (
    <AccordionItem value={report.id}>
      <AccordionTrigger className="gap-3 py-3.5 hover:no-underline">
        <span className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left">
          <span className="flex flex-wrap items-center gap-2">
            <span className="type-body-sm-medium text-fg-heading">
              {ticketTitle(report, "a record")}
            </span>
            <Tag tone={ticketStatusTones[report.status]}>{ticketStatusLabels[report.status]}</Tag>
          </span>
          <span className="type-caption text-fg-caption">
            {[
              report.patient.name,
              `HIN ${report.patient.hin}`,
              report.reference,
              `Sent ${formatDateCommaTime(new Date(report.sentAt))}`,
            ].join(" · ")}
          </span>
        </span>
      </AccordionTrigger>
      {/* Mounted only while open, so a report is read when someone opens it. */}
      <AccordionContent>
        <ReportBody id={report.id} />
      </AccordionContent>
    </AccordionItem>
  );
}

const at = (time: string | null) => (time ? formatDateCommaTime(new Date(time)) : null);

const detailRows = (report: PatientReportDetail): [string, string | null][] => [
  ["Patient", `${report.patient.name} · HIN ${report.patient.hin}`],
  ["Reported by", report.filedBy],
  [
    "About",
    report.aboutProfile
      ? "Their personal details (name, date of birth or gender)"
      : (report.recordLabel ?? report.record?.type ?? null),
  ],
  ["Record", report.record && `${report.record.type}, added ${at(report.record.at)}`],
  ["Facility", report.facility],
  ["What’s wrong", problemLabel(report.problem)],
  ["Who opened the record", report.access?.who ?? null],
  ["What they did", report.access?.did ?? null],
  ["Where", report.access?.facility ?? null],
  ["When", at(report.access?.at ?? null)],
  ["Their message", report.message],
  ["Review started", at(report.reviewedAt)],
  ["Resolved", at(report.resolvedAt)],
  ["Withdrawn", at(report.withdrawnAt)],
  ["Your answer", report.resolutionNote],
];

function ReportBody({ id }: { id: string }) {
  const { data: report, isError, refetch } = useQuery(patientReportQuery(id));
  const answer = useAnswerReport(id);
  const [resolving, setResolving] = useState(false);
  if (!report) {
    return isError ? (
      <p className="type-body-sm-regular text-fg-caption">
        We couldn’t load this report. Try again in a moment.
      </p>
    ) : (
      <ListSkeleton />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col divide-y rounded-lg border">
        {detailRows(report)
          .filter((row): row is [string, string] => !!row[1])
          .map(([label, value]) => (
            <div key={label} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[12rem_1fr] sm:gap-3">
              <dt className="type-body-sm-regular text-fg-caption">{label}</dt>
              <dd className="type-body-sm-regular break-words whitespace-pre-line text-fg-heading">
                {value}
              </dd>
            </div>
          ))}
      </dl>
      {report.attachments.length > 0 && (
        <PrivateFileList files={report.attachments} onRetry={() => void refetch()} />
      )}
      {report.status === "sent" && (
        <Button
          size="sm"
          className="self-end type-caption-semibold font-sans"
          loading={answer.isPending}
          onClick={() =>
            answer.mutate(
              { step: "start-review" },
              {
                onSuccess: () =>
                  toast.success(`${report.reference} is in review. We’ve told the patient.`),
                onError: (error) => toast.error(getErrorMessage(error)),
              },
            )
          }
        >
          Start review
        </Button>
      )}
      {report.status === "under_review" && (
        <Button
          size="sm"
          className="self-end type-caption-semibold font-sans"
          onClick={() => setResolving(true)}
        >
          Resolve
        </Button>
      )}
      {resolving && <ResolveReportDialog report={report} onClose={() => setResolving(false)} />}
    </div>
  );
}
