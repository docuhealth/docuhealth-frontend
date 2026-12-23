import { useQuery } from "@tanstack/react-query";
import { supportReportsQuery } from "@/features/patient/api/pending-support";
import { myTicketsQuery } from "@/features/patient/api/support-tickets";
import { reportSummary, ticketSummary } from "@/features/patient/lib/support";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";
import { compareTimes } from "@/lib/compare-times";

/**
 * Everything sent about whoever's record is showing, newest first: reports, and the patient's
 * own messages to support and app problems (pending). `reports` is undefined until read.
 */
export function useReports() {
  const tickets = useQuery(myTicketsQuery());
  const sent = useOwnQuery(supportReportsQuery(), { reports: [] }).data?.reports ?? [];
  return {
    isError: tickets.isError,
    reports:
      tickets.data &&
      [...tickets.data.map(ticketSummary), ...sent.map(reportSummary)].toSorted((a, b) =>
        compareTimes(b.sentAt, a.sentAt),
      ),
  };
}
