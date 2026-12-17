import { labResultsQuery } from "@/features/patient/api/pending";
import { labReportsQuery } from "@/features/patient/api/pending-results";
import { labTestsOf } from "@/features/patient/lib/results";
import { useVisits } from "@/features/patient/lib/use-visits";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";

/**
 * The patient's lab tests with their values and reports, newest first (`undefined` while
 * loading). TODO(api): values and reports are pending records, empty outside the mock dev server.
 */
export function useTestResults() {
  const visits = useVisits();
  // Pending values and reports: the signed-in patient's own, none for anyone else.
  const results = useOwnQuery(labResultsQuery(), []);
  const reports = useOwnQuery(labReportsQuery(), []);
  const tests =
    visits.data && results.data && reports.data
      ? labTestsOf(visits.data, results.data, reports.data)
      : undefined;
  return { tests, isError: visits.isError || results.isError || reports.isError };
}
