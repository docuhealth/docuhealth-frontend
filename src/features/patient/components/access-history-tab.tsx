import { BuildingIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { appointmentsQuery } from "@/features/patient/api/queries";
import { accessHistoryQuery, type Share } from "@/features/patient/api/pending-sharing";
import { AccessSharesBanner } from "@/features/patient/components/access-shares-banner";
import { FacilityFilter } from "@/features/patient/components/facility-filter";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SharePersonRow } from "@/features/patient/components/share-person-row";
import { ShareReportLink } from "@/features/patient/components/share-report-link";
import { facilitiesOf } from "@/features/patient/lib/records";
import { accessEventTag, accessFacilities, eventsAt } from "@/features/patient/lib/sharing";
import { usePatient } from "@/features/patient/lib/use-patient";
import { useVisits } from "@/features/patient/lib/use-visits";
import { formatDateCommaTime } from "@/lib/format";

// TODO(api): no access log for patients yet; see `pending-sharing.ts`.

/**
 * "Access history": who opened the record (or dispensed from it, or the patient sharing it),
 * newest first, filtered by facility, under a banner about the shares that run (`running`).
 */
export function AccessHistoryTab({ running }: { running: Share[] }) {
  const { data: events, isError } = useQuery(accessHistoryQuery());
  const { data: visits = [] } = useVisits();
  const { data: appointments = [] } = useQuery(appointmentsQuery());
  const { name } = usePatient();
  const [facility, setFacility] = useState<string | null>(null);

  if (!events && !isError) return <ListSkeleton />;
  const all = events ?? [];
  const shown = eventsAt(all, facility);

  return (
    <section aria-label="Access history" className="flex flex-col gap-4">
      <FacilityFilter
        facilities={accessFacilities(facilitiesOf(visits, appointments), all)}
        value={facility}
        onChange={setFacility}
        allLabel="All"
      />
      <AccessSharesBanner running={running} />
      {shown.length === 0 ? (
        facility ? (
          <PatientEmpty
            icon={<BuildingIcon />}
            title={`No access from ${facility}`}
            description={`No one at ${facility} has opened your record in the last 30 days. If they do, you’ll see it here.`}
          />
        ) : (
          <PatientEmpty
            icon={<ShieldCheckIcon />}
            title="No one has opened your record yet"
            description="When a doctor, pharmacist or lab opens your record, you’ll see who it was, when, and why."
          />
        )
      ) : (
        <RecordList label="Who opened your record">
          {shown.map((event) => (
            <SharePersonRow
              key={event.id}
              name={event.byPatient ? "You" : event.viewer.name}
              avatarName={event.byPatient ? name || event.viewer.name : event.viewer.name}
              photoUrl={null}
              detail={event.place ?? event.facility ?? ""}
              when={formatDateCommaTime(new Date(event.at))}
              tag={accessEventTag(event)}
            />
          ))}
        </RecordList>
      )}
      <ShareReportLink facility={facility ?? undefined} />
    </section>
  );
}
