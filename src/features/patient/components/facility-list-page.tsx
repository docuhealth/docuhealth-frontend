import { ListSkeleton } from "@/components/dashboard/skeletons";
import { FacilityEmpty } from "@/features/patient/components/facility-empty";
import { FacilityRow } from "@/features/patient/components/facility-row";
import { PageHeading } from "@/features/patient/components/page-heading";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { useFacilities } from "@/features/patient/lib/use-facilities";
import { plural } from "@/lib/format";

/**
 * The hospitals and clinics that hold the patient's records, most recently visited first, each
 * opening its page. Where a bookable hospital is comes from the API; TODO(api): other
 * facilities' locations and photos are pending (api/pending-health.ts).
 */
export function FacilityListPage() {
  const { loading, facilities } = useFacilities();

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title="Healthcare facilities"
        back={{ to: "/patient/health", label: "Back to Health" }}
      />
      {loading ? (
        <ListSkeleton />
      ) : facilities.length === 0 ? (
        <FacilityEmpty />
      ) : (
        <>
          <p className="type-body-sm-regular text-fg-body">
            Hospitals and clinics that hold your records. Your care history stays linked to your
            HIN.
          </p>
          <section className="flex flex-col gap-2">
            <SectionLabel>{plural(facilities.length, "facility", "facilities")}</SectionLabel>
            <RecordList label="Healthcare facilities">
              {facilities.map((facility) => (
                <FacilityRow key={facility.id} facility={facility} />
              ))}
            </RecordList>
          </section>
        </>
      )}
    </div>
  );
}
