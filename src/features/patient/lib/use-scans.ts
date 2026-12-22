import { useQuery } from "@tanstack/react-query";
import { scanReportsQuery } from "@/features/patient/api/pending";
import { myScansQuery } from "@/features/patient/api/results";
import { scanViews } from "@/features/patient/lib/scans";
import { useActiveProfile } from "@/features/patient/lib/use-viewed-person";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";

/**
 * The scans of whoever's record is showing, with their steps and approved reports, newest first
 * (`undefined` while loading). TODO(api): the body part and type come from the pending scan
 * records, the signed-in patient's own on the mock dev server only.
 */
export function useScans() {
  const profile = useActiveProfile();
  const items = useQuery(myScansQuery(profile.kind === "self" ? null : profile.hin));
  const reports = useOwnQuery(scanReportsQuery(), []);
  const scans = items.data && reports.data ? scanViews(items.data, reports.data) : undefined;
  return {
    scans,
    isError: items.isError || reports.isError,
    /** Read the scans again, for new image links. */
    refetch: () => void items.refetch(),
  };
}
