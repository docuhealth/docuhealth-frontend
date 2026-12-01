import { useQuery } from "@tanstack/react-query";
import { facilityDetailsQuery } from "@/features/patient/api/pending-facilities";
import { facilityProfilesQuery } from "@/features/patient/api/pending-health";
import { appointmentsQuery, checkInsQuery, drugsQuery } from "@/features/patient/api/queries";
import { facilityDoctors, facilityRecords, facilityViews } from "@/features/patient/lib/facilities";
import { useScans } from "@/features/patient/lib/use-scans";
import { useTestResults } from "@/features/patient/lib/use-test-results";
import { useVisits } from "@/features/patient/lib/use-visits";

/**
 * The facilities that hold the patient's records, most recently visited first, and whether
 * they're still loading. TODO(api): locations and photos are pending (api/pending-health.ts).
 */
export function useFacilities() {
  const visits = useVisits();
  const appointments = useQuery(appointmentsQuery());
  const checkIns = useQuery(checkInsQuery());
  const profiles = useQuery(facilityProfilesQuery()).data ?? [];
  const loading =
    (!visits.data && !visits.isError) ||
    (!appointments.data && !appointments.isError) ||
    (!checkIns.data && !checkIns.isError);
  return {
    loading,
    visits: visits.data ?? [],
    facilities: facilityViews(
      visits.data ?? [],
      appointments.data ?? [],
      checkIns.data ?? [],
      profiles,
    ),
  };
}

/**
 * One facility (`null` when the patient has none by that id), its records by kind, the doctors
 * seen there, and how to reach it. TODO(api): address, phone, hours and documents other than
 * visit notes are pending (api/pending-facilities.ts).
 */
export function useFacility(facilityId: string) {
  const { loading, visits, facilities } = useFacilities();
  const { tests, isError: testsFailed } = useTestResults();
  const { scans, isError: scansFailed } = useScans();
  const drugs = useQuery(drugsQuery());
  const details = useQuery(facilityDetailsQuery());

  const facility = facilities.find((entry) => entry.id === facilityId) ?? null;
  const detail = details.data?.find((entry) => entry.name === facility?.name) ?? null;
  return {
    loading:
      loading ||
      (!tests && !testsFailed) ||
      (!scans && !scansFailed) ||
      (!drugs.data && !drugs.isError) ||
      (!details.data && !details.isError),
    facility,
    detail,
    records: facility
      ? facilityRecords(facility.name, {
          visits,
          tests: tests ?? [],
          scans: scans ?? [],
          drugs: drugs.data ?? [],
          documents: detail?.documents ?? [],
        })
      : null,
    doctors: facility ? facilityDoctors(visits, facility.name) : [],
  };
}
