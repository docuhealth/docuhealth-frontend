import { useQuery } from "@tanstack/react-query";
import { CountTab, CountTabsList } from "@/components/dashboard/count-tabs";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { EmptyState } from "@/components/empty-state";
import { Accordion } from "@/components/ui/accordion";
import { Tabs } from "@/components/ui/tabs";
import {
  patientReportCountQuery,
  patientReportsQuery,
  REPORTS_PAGE_SIZE,
} from "@/features/support-reports/api/reports";
import { PatientReportItem } from "@/features/support-reports/components/patient-report-item";
import { useListState, usePageInRange } from "@/lib/list-memory";
import { ticketStatuses, type TicketStatus } from "@/lib/support-tickets";

/** The statuses as the queue's tabs; "sent" is what no one has started on. */
const tabLabels: Record<TicketStatus, string> = {
  sent: "New",
  under_review: "In review",
  resolved: "Resolved",
  withdrawn: "Withdrawn",
};

const emptyIn: Record<TicketStatus, string> = {
  sent: "No new reports.",
  under_review: "No reports are being reviewed.",
  resolved: "No reports resolved yet.",
  withdrawn: "No reports were withdrawn.",
};

/**
 * What patients reported, by status, oldest first: a new one is taken into review, then resolved
 * with a note the patient reads. `description` says which reports come here.
 */
export function PatientReports({ description }: { description: string }) {
  const [status, setStatus] = useListState<TicketStatus>("support-reports.status", "sent");
  const [page, setPage] = useListState("support-reports.page", 1);
  const { data, error } = useQuery(patientReportsQuery(status, page));
  usePageInRange(error, page, setPage);

  const empty =
    error && !data
      ? "We couldn’t load the reports. Try again in a moment."
      : data?.items.length === 0 && emptyIn[status];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-0.5">
        <h1 className="type-h4">Patient reports</h1>
        <p className="type-body-sm-regular text-fg-caption">{description}</p>
      </div>

      <section aria-label="Reports" className="rounded-xl border bg-card p-4">
        <Tabs
          value={status}
          onValueChange={(next) => {
            setStatus(next as TicketStatus);
            setPage(1);
          }}
          className="gap-0"
        >
          <CountTabsList className="-mx-4 w-auto px-4">
            {ticketStatuses.map((value) => (
              <StatusTab key={value} status={value} />
            ))}
          </CountTabsList>
        </Tabs>

        {empty ? (
          <EmptyState compact description={empty} />
        ) : !data ? (
          <ListSkeleton className="py-4" />
        ) : (
          <Accordion type="multiple" className="flex flex-col">
            {data.items.map((report) => (
              <PatientReportItem key={report.id} report={report} />
            ))}
          </Accordion>
        )}
        {data && data.total > REPORTS_PAGE_SIZE && (
          <TablePagination
            page={page}
            pageSize={REPORTS_PAGE_SIZE}
            total={data.total}
            onPageChange={setPage}
          />
        )}
      </section>
    </div>
  );
}

function StatusTab({ status }: { status: TicketStatus }) {
  const { data: count } = useQuery(patientReportCountQuery(status));
  return (
    <CountTab value={status} count={count}>
      {tabLabels[status]}
    </CountTab>
  );
}
