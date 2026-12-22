import { useListState } from "@/lib/list-memory";
import { ShareNetworkIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { sharesQuery } from "@/features/patient/api/sharing";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList } from "@/features/patient/components/patient-ui";
import { ShareFilterChips } from "@/features/patient/components/share-filter-chips";
import { SharePersonRow } from "@/features/patient/components/share-person-row";
import {
  acceptLine,
  facilityLabel,
  filterShares,
  type ShareFilter,
  shareCounts,
  shareLine,
  shareTag,
} from "@/features/patient/lib/sharing";

/**
 * "Your shares": every share of the patient's record (whoever started it), filtered by All /
 * Active / Expired / Stopped; each opens its details.
 */
export function YourSharesPage() {
  const { data: shares, isError } = useQuery(sharesQuery());
  const [filter, setFilter] = useListState<ShareFilter>("patient.your-shares-page.filter", "all");
  // Statuses as of when the page opened.
  const [now] = useState(() => new Date());
  const list = shares ?? (isError ? [] : null);

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Your shares"
        back={{
          to: "/patient/sharing/$tab",
          params: { tab: "privacy" },
          label: "Back to Privacy & consent",
        }}
      />
      {!list ? (
        <ListSkeleton />
      ) : list.length === 0 ? (
        <PatientEmpty
          icon={<ShareNetworkIcon />}
          title="No shared records yet"
          description="Records you’ve shared with doctors or others will appear here."
        />
      ) : (
        <>
          <ShareFilterChips value={filter} counts={shareCounts(list, now)} onChange={setFilter} />
          <RecordList label="Your shares">
            {filterShares(list, filter, now).map((share) => (
              <SharePersonRow
                key={share.id}
                name={share.recipient.name}
                photoUrl={share.recipient.photoUrl}
                detail={facilityLabel(share.facility)}
                when={acceptLine(share, now) ?? shareLine(share, now)}
                tag={shareTag(share, now)}
                to="/patient/sharing/shares/$shareId"
                params={{ shareId: share.id }}
              />
            ))}
          </RecordList>
        </>
      )}
    </div>
  );
}
