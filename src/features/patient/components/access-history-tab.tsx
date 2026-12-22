import { BuildingIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import {
  type AccessAction,
  accessHistoryPagesQuery,
  type Share,
} from "@/features/patient/api/sharing";
import { Button } from "@/components/ui/button";
import { AccessSharesBanner } from "@/features/patient/components/access-shares-banner";
import { FacilityFilter } from "@/features/patient/components/facility-filter";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SharePersonRow } from "@/features/patient/components/share-person-row";
import { ShareReportLink } from "@/features/patient/components/share-report-link";
import {
  accessActionLabels,
  accessEventName,
  accessEventLine,
  accessEventTag,
  accessEventWhen,
  accessFacilities,
} from "@/features/patient/lib/sharing";
import { usePatient } from "@/features/patient/lib/use-patient";

const actions = Object.keys(accessActionLabels) as AccessAction[];

/**
 * "Access history": who opened the record (a facility's staff, or someone it was shared with) or a
 * chat, which pharmacy dispensed from it, and what happened to the shares, newest first, a page at
 * a time, filtered by facility and by what happened, under a banner about the shares that run
 * (`running`). TODO(api): the facility chips are the facilities among the entries loaded.
 */
export function AccessHistoryTab({ running }: { running: Share[] }) {
  const { name, hin } = usePatient();
  const [facility, setFacility] = useState<{ id: string; name: string } | null>(null);
  const [action, setAction] = useState<AccessAction | null>(null);
  const all = useInfiniteQuery(accessHistoryPagesQuery(null, null));
  // The same query while nothing is filtered.
  const history = useInfiniteQuery(accessHistoryPagesQuery(action, facility?.id ?? null));

  if (!history.data && !history.isError) return <ListSkeleton />;
  const shown = history.data ?? [];
  const facilities = accessFacilities(all.data ?? []);

  return (
    <section aria-label="Access history" className="flex flex-col gap-4">
      {facilities.length > 1 && (
        <FacilityFilter
          facilities={facilities.map((each) => each.name)}
          value={facility?.name ?? null}
          onChange={(name) => setFacility(facilities.find((each) => each.name === name) ?? null)}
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
      {history.isError && shown.length === 0 ? (
        <PatientEmpty
          icon={<ShieldCheckIcon />}
          title="We couldn’t load your access history"
          description="Check your connection and try again in a moment."
        />
      ) : shown.length === 0 ? (
        facility ? (
          <PatientEmpty
            icon={<BuildingIcon />}
            title={`No access from ${facility.name}`}
            description={`Nothing here from ${facility.name}${action ? " of this kind" : ""}. If they open your record, you’ll see it here.`}
          />
        ) : (
          <PatientEmpty
            icon={<ShieldCheckIcon />}
            title={action ? "Nothing of this kind yet" : "No one has opened your record yet"}
            description="When hospital staff or someone you share with opens your record, or a pharmacy dispenses your medicines, you’ll see who it was and when."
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
                detail={accessEventLine(event)}
                when={accessEventWhen(event)}
                tag={accessEventTag(event)}
                to={event.shareId ? "/patient/sharing/shares/$shareId" : undefined}
                params={event.shareId ? { shareId: event.shareId } : undefined}
              />
            );
          })}
        </RecordList>
      )}
      {history.hasNextPage && (
        <Button
          type="button"
          variant="outline"
          loading={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
          className="h-11 self-center px-6 type-heading-sm"
        >
          Show earlier
        </Button>
      )}
      <ShareReportLink facility={facility?.name} />
    </section>
  );
}
