import { BuildingIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { type AccessAction, accessHistoryQuery, type Share } from "@/features/patient/api/sharing";
import { AccessSharesBanner } from "@/features/patient/components/access-shares-banner";
import { FacilityFilter } from "@/features/patient/components/facility-filter";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SharePersonRow } from "@/features/patient/components/share-person-row";
import { ShareReportLink } from "@/features/patient/components/share-report-link";
import {
  accessActionLabels,
  accessEventName,
  accessEventPlace,
  accessEventTag,
  accessFacilities,
  eventsAt,
} from "@/features/patient/lib/sharing";
import { usePatient } from "@/features/patient/lib/use-patient";
import { formatDateCommaTime } from "@/lib/format";

const actions = Object.keys(accessActionLabels) as AccessAction[];

/**
 * "Access history": who read the record through a share, which pharmacy dispensed from it, and
 * what happened to the shares (started, accepted, changed, stopped), newest first, filtered by
 * facility and by what happened, under a banner about the shares that run (`running`).
 * TODO(api): reads the latest 100 entries; the facility chips are the facilities among them.
 */
export function AccessHistoryTab({ running }: { running: Share[] }) {
  const { data: events, isError } = useQuery(accessHistoryQuery());
  const { name, hin } = usePatient();
  const [facility, setFacility] = useState<string | null>(null);
  const [action, setAction] = useState<AccessAction | null>(null);

  if (!events && !isError) return <ListSkeleton />;
  const all = events ?? [];
  const shown = eventsAt(all, facility, action);
  const facilities = accessFacilities(all);

  return (
    <section aria-label="Access history" className="flex flex-col gap-4">
      {facilities.length > 1 && (
        <FacilityFilter
          facilities={facilities}
          value={facility}
          onChange={setFacility}
          allLabel="All facilities"
        />
      )}
      <FacilityFilter
        facilities={actions.map((each) => accessActionLabels[each])}
        value={action && accessActionLabels[action]}
        onChange={(label) =>
          setAction(actions.find((each) => accessActionLabels[each] === label) ?? null)
        }
        allLabel="Everything"
      />
      <AccessSharesBanner running={running} />
      {shown.length === 0 ? (
        facility ? (
          <PatientEmpty
            icon={<BuildingIcon />}
            title={`No access from ${facility}`}
            description={`Nothing here from ${facility}${action ? " of this kind" : ""}. If they open your record, you’ll see it here.`}
          />
        ) : (
          <PatientEmpty
            icon={<ShieldCheckIcon />}
            title={action ? "Nothing of this kind yet" : "No one has opened your record yet"}
            description="When someone you share with opens your record, or a pharmacy dispenses your medicines, you’ll see who it was and when."
          />
        )
      ) : (
        <RecordList label="Who opened your record">
          {shown.map((event) => {
            const who = accessEventName(event, hin);
            return (
              <SharePersonRow
                key={event.id}
                name={who}
                avatarName={who === "You" ? name || event.viewer.name : event.viewer.name}
                photoUrl={null}
                detail={accessEventPlace(event)}
                when={formatDateCommaTime(new Date(event.at))}
                tag={accessEventTag(event)}
                to={event.shareId ? "/patient/sharing/shares/$shareId" : undefined}
                params={event.shareId ? { shareId: event.shareId } : undefined}
              />
            );
          })}
        </RecordList>
      )}
      <ShareReportLink facility={facility ?? undefined} />
    </section>
  );
}
