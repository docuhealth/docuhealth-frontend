import { useQuery } from "@tanstack/react-query";
import { visitsQuery } from "@/features/patient/api/queries";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";

/**
 * The visit summaries of whoever's record is showing, newest first (`GET /api/records/summaries`,
 * with `X-Acting-For` for someone else). Nothing is fetched while the person is looked up.
 */
export function useVisits() {
  const viewed = useViewedPerson();
  return useQuery({ ...visitsQuery(), enabled: viewed !== "loading" });
}
