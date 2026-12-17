import { scanReportsQuery } from "@/features/patient/api/pending";
import { scansOf } from "@/features/patient/lib/records";
import { scanViews } from "@/features/patient/lib/scans";
import { useVisits } from "@/features/patient/lib/use-visits";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";

/**
 * The patient's scans with their reports, newest first (`undefined` while loading). TODO(api):
 * reports come from the pending scan reports, empty outside the mock dev server.
 */
export function useScans() {
  const visits = useVisits();
  // Pending reports: the signed-in patient's own, none for anyone else.
  const reports = useOwnQuery(scanReportsQuery(), []);
  const scans =
    visits.data && reports.data ? scanViews(scansOf(visits.data), reports.data) : undefined;
  return { scans, isError: visits.isError || reports.isError };
}
