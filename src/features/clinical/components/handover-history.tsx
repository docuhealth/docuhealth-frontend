import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FilterSelect } from "@/components/dashboard/filter-select";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { Accordion } from "@/components/ui/accordion";
import {
  HANDOVERS_PAGE_SIZE,
  type HandoverRole,
  handoversQuery,
} from "@/features/clinical/api/handovers";
import { HandoverItem } from "@/features/clinical/components/handover-item";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/dashboard/skeletons";

const directionLabels = { received: "Received", sent: "Sent" } as const;
type Direction = keyof typeof directionLabels;

/**
 * The handovers a doctor or nurse has given and taken, newest first; each opens to show what was
 * handed over. A nurse's come as received or sent; a doctor's come together, each marked.
 */
export function HandoverHistory({ staff: role, myId }: { staff: HandoverRole; myId: string }) {
  const [direction, setDirection] = useState<Direction>("received");
  const [page, setPage] = useState(1);
  const { data, isError } = useQuery(handoversQuery(role, direction, page));
  // When the page opened, for "Today" and "Yesterday".
  const [now] = useState(() => new Date());

  const empty = isError
    ? "We couldn’t load the handovers. Try again in a moment."
    : data?.items.length === 0 && "No handovers yet.";

  return (
    <section aria-label="Handovers" className="rounded-xl border bg-card px-4 py-3">
      <div className="flex min-h-9 items-center justify-between gap-3 pb-2">
        <h2 className="type-h5">
          {role === "nurse" ? directionLabels[direction] : "All handovers"}
        </h2>
        {role === "nurse" && (
          <FilterSelect
            label="Handovers"
            size="sm"
            value={direction}
            options={directionLabels}
            onChange={(next) => {
              setDirection(next);
              setPage(1);
            }}
          />
        )}
      </div>
      {empty || !data ? (
        <div>
          {empty ? <EmptyState compact description={empty} /> : <ListSkeleton className="py-4" />}
        </div>
      ) : (
        <Accordion type="multiple" className="flex flex-col border-t">
          {data.items.map((handover) => (
            <HandoverItem
              key={handover.id}
              handover={handover}
              sent={role === "nurse" ? direction === "sent" : handover.fromId === myId}
              marked={role === "doctor"}
              now={now}
            />
          ))}
        </Accordion>
      )}
      {data && !isError && data.total > HANDOVERS_PAGE_SIZE && (
        <TablePagination
          page={page}
          pageSize={HANDOVERS_PAGE_SIZE}
          total={data.total}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}
