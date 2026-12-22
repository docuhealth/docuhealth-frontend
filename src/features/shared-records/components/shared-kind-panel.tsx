import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import {
  type ShareKind,
  shareKindLabels,
  sharedRecordsQuery,
} from "@/features/shared-records/api/shared-records";
import { SharedEntryView } from "@/features/shared-records/components/shared-entry-view";

/**
 * One kind of a shared record (one tab). It's read only once its tab is opened: each read is
 * written to the patient's access history.
 */
export function SharedKindPanel({ shareId, kind }: { shareId: string; kind: ShareKind }) {
  const { data, error, refetch } = useQuery(sharedRecordsQuery(shareId, kind));
  const label = shareKindLabels[kind].toLowerCase();

  if (error) {
    return (
      <EmptyState
        compact
        description={
          isAxiosError(error) && error.response?.status === 404
            ? "This share has ended or no longer includes this. Ask the patient to share again."
            : `We couldn’t load the ${label}. Try again in a moment.`
        }
      />
    );
  }
  if (!data) return <ListSkeleton className="py-4" />;
  if (data.length === 0) {
    return <EmptyState compact description={`No ${label} in this patient’s record yet.`} />;
  }
  return (
    <ul aria-label={shareKindLabels[kind]} className="flex flex-col gap-3">
      {data.map((entry) => (
        <SharedEntryView key={entry.id} entry={entry} onRetry={() => void refetch()} />
      ))}
    </ul>
  );
}
