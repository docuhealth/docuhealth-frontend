import { CalendarPlusIcon, HospitalIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CardSkeleton, ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { bookingFacilitiesQuery } from "@/features/patient/api/appointments";
import { BookingDialog } from "@/features/patient/components/booking-dialog";
import { FacilityContact } from "@/features/patient/components/facility-contact";
import { FacilityDoctorRow } from "@/features/patient/components/facility-doctor-row";
import { FacilityHeaderCard } from "@/features/patient/components/facility-header-card";
import { FacilityKindIcon } from "@/features/patient/components/facility-kind-icon";
import { FacilityRecordTile } from "@/features/patient/components/facility-record-tile";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import {
  type FacilityRecordKind,
  facilityHeaderLine,
  facilityRecordKinds,
} from "@/features/patient/lib/facilities";
import { useFacility } from "@/features/patient/lib/use-facilities";

const kinds = Object.keys(facilityRecordKinds) as FacilityRecordKind[];

/**
 * One facility: where it is and since when, booking there, its records by kind, the doctors seen
 * there and how to reach it. TODO(api): address, phone and hours are pending
 * (api/pending-facilities.ts).
 */
export function FacilityDetails({ facilityId }: { facilityId: string }) {
  const { loading, facility, detail, records, doctors } = useFacility(facilityId);
  const { data: bookable } = useQuery(bookingFacilitiesQuery());
  const [booking, setBooking] = useState(false);
  // Booking goes by the hospital's sqid: a booking's, else the bookable hospital of that name.
  const hospitalId =
    facility?.hospitalId ?? bookable?.find((entry) => entry.name === facility?.name)?.id;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title={facility?.name ?? "Healthcare facility"}
        back={{ to: "/patient/health/facilities", label: "Back to Healthcare facilities" }}
      />
      {loading ? (
        <>
          <CardSkeleton lines={2} />
          <ListSkeleton />
        </>
      ) : !facility || !records ? (
        <PatientEmpty
          icon={<HospitalIcon />}
          title="Facility not found"
          description="It may no longer hold any of your records."
        />
      ) : (
        <>
          <FacilityHeaderCard facility={facility} line={facilityHeaderLine(facility)}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBooking(true)}
              className="h-10 w-full border-primary type-heading-sm text-primary hover:bg-brand-50 hover:text-primary"
            >
              <CalendarPlusIcon data-icon="inline-start" />
              Book an appointment
            </Button>
          </FacilityHeaderCard>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <section className="flex flex-col gap-2">
              <SectionLabel>Your records here</SectionLabel>
              <ul aria-label="Your records here" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {kinds.map((kind) => (
                  <li key={kind}>
                    <FacilityRecordTile
                      facilityId={facility.id}
                      kind={kind}
                      label={facilityRecordKinds[kind].tile}
                      icon={<FacilityKindIcon kind={kind} />}
                      records={records[kind]}
                    />
                  </li>
                ))}
              </ul>
            </section>
            <div className="flex flex-col gap-6">
              <section className="flex flex-col gap-2">
                <SectionLabel>Doctors you’ve seen</SectionLabel>
                {doctors.length ? (
                  <ul
                    aria-label="Doctors you’ve seen"
                    className="flex flex-col divide-y rounded-xl border bg-card"
                  >
                    {doctors.map((doctor) => (
                      <FacilityDoctorRow key={doctor.name} doctor={doctor} />
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl border bg-card px-4 py-3 type-body-sm-regular text-fg-caption">
                    No doctors on record here yet.
                  </p>
                )}
              </section>
              <section className="flex flex-col gap-2">
                <SectionLabel>Contact & hours</SectionLabel>
                <FacilityContact detail={detail} />
              </section>
            </div>
          </div>
        </>
      )}
      <BookingDialog open={booking} onOpenChange={setBooking} facilityId={hospitalId} />
    </div>
  );
}
