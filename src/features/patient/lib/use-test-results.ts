import { useQuery } from "@tanstack/react-query";
import { labReportsQuery } from "@/features/patient/api/pending-results";
import { myLabTestsQuery } from "@/features/patient/api/results";
import { labTestsOf } from "@/features/patient/lib/results";
import { useActiveProfile } from "@/features/patient/lib/use-viewed-person";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";

/**
 * The lab tests of whoever's record is showing, with their steps and accepted values, newest
 * first (`undefined` while loading). TODO(api): the lab's extras (specimen, meanings, history,
 * amendments) are pending records, the signed-in patient's own on the mock dev server only.
 */
export function useTestResults() {
  const profile = useActiveProfile();
  const items = useQuery(myLabTestsQuery(profile.kind === "self" ? null : profile.hin));
  const reports = useOwnQuery(labReportsQuery(), []);
  const tests = items.data && reports.data ? labTestsOf(items.data, reports.data) : undefined;
  return { tests, isError: items.isError || reports.isError };
}
