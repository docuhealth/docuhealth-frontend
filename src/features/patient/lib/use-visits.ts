import { useQuery } from "@tanstack/react-query";
import { visitsQuery } from "@/features/patient/api/queries";
import { usePatient } from "@/features/patient/lib/use-patient";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";

/**
 * The visit summaries of whoever's record is showing, newest first: the signed-in patient's, or
 * a dependant's (`GET /api/records/summaries/{hin}` takes a dependant's HIN). The API refuses the
 * HIN of someone the patient is a proxy for, so for them (and while the person is looked up)
 * nothing is fetched. TODO(api): visit summaries for a proxy's patient.
 */
export function useVisits() {
  const { hin } = usePatient();
  const viewed = useViewedPerson();
  const recordHin =
    viewed === "self" ? hin : viewed === "loading" || viewed.kind === "proxy" ? "" : viewed.hin;
  return useQuery(visitsQuery(recordHin));
}
