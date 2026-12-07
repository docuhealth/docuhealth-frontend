import { useQuery } from "@tanstack/react-query";
import { bookingFacilitiesQuery, hospitalOf } from "@/features/patient/api/appointments";
import { facilityDetailsQuery } from "@/features/patient/api/pending-facilities";
import { facilityProfilesQuery } from "@/features/patient/api/pending-health";
import { appointmentsQuery, checkInsQuery, drugsQuery } from "@/features/patient/api/queries";
import { facilityDoctors, facilityRecords, facilityViews } from "@/features/patient/lib/facilities";
import { useScans } from "@/features/patient/lib/use-scans";
import { useTestResults } from "@/features/patient/lib/use-test-results";
import { useVisits } from "@/features/patient/lib/use-visits";

/**
 * The facilities that hold the patient's records, most recently visited first, and whether
 * they're still loading. Where they are and their photos come from the bookable hospitals;
 * TODO(api): for other facilities, from the pending profiles (api/pending-health.ts).
 */
export function useFacilities() {
  const visits = useVisits();
  const appointments = useQuery(appointmentsQuery());
  const checkIns = useQuery(checkInsQuery());
  const profiles = useQuery(facilityProfilesQuery()).data ?? [];
  const hospitals = useQuery(bookingFacilitiesQuery());
  const loading =
    (!visits.data && !visits.isError) ||
    (!appointments.data && !appointments.isError) ||
    (!checkIns.data && !checkIns.isError) ||
    (!hospitals.data && !hospitals.isError);
  return {
    loading,
    visits: visits.data ?? [],
    facilities: facilityViews(
      visits.data ?? [],
      appointments.data ?? [],
      checkIns.data ?? [],
      profiles,
      hospitals.data,
    ),
    hospitals: hospitals.data,
  };
}

/** How to reach a facility and when it's open; null for what isn't known. */
export type FacilityContactInfo = {
  address: string | null;
  phone: string | null;
  hours: string | null;
  hoursNote: string | null;
};

/**
 * One facility (`null` when the patient has none by that id), its records by kind, the doctors
 * seen there, and how to reach it: the bookable hospital's address and phone. TODO(api): hours,
 * documents other than visit notes, and the address and phone of a facility that isn't a
 * bookable hospital are pending (api/pending-facilities.ts).
 */
export function useFacility(facilityId: string) {
  const { loading, visits, facilities, hospitals } = useFacilities();
  const { tests, isError: testsFailed } = useTestResults();
  const { scans, isError: scansFailed } = useScans();
  const drugs = useQuery(drugsQuery());
  const details = useQuery(facilityDetailsQuery());

  const facility = facilities.find((entry) => entry.id === facilityId) ?? null;
  const detail = details.data?.find((entry) => entry.name === facility?.name) ?? null;
  const hospital = facility
    ? hospitalOf(hospitals, { id: facility.hospitalId, name: facility.name })
    : null;
  const contact: FacilityContactInfo = {
    address: hospital?.address ?? detail?.address ?? null,
    phone: hospital?.phone ?? detail?.phone ?? null,
    hours: detail?.hours ?? null,
    hoursNote: detail?.hoursNote ?? null,
  };
  return {
    loading:
      loading ||
      (!tests && !testsFailed) ||
      (!scans && !scansFailed) ||
      (!drugs.data && !drugs.isError) ||
      (!details.data && !details.isError),
    facility,
    contact,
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
