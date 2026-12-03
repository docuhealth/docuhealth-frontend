import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { TablePagination } from "@/components/dashboard/table-pagination";
import { EmptyState } from "@/components/empty-state";
import { medicationHistoryQuery } from "@/features/clinical/api/medication-history";
import { RecordEventDetails } from "@/features/clinical/components/record-event-details";
import { formatDayAndTime } from "@/lib/format";

const PAGE_SIZE = 5;

/**
 * Every medicine the patient has had, across stays and visits, newest first: who prescribed or
 * recorded it and when, then the drug in full (dose, form, route, frequency, duration, status).
 */
export function MedicationHistory({ hin }: { hin: string }) {
  const { data, isError } = useQuery(medicationHistoryQuery(hin));
  const [page, setPage] = useState(1);
  // When the page opened, for "Today" and "Yesterday".
  const [now] = useState(() => new Date());

  const empty = isError
    ? "We couldn’t load the medication history. Try again in a moment."
    : data?.length === 0 && "No medicines on record for this patient yet.";

  if (empty || !data) {
    return (
      <section aria-label="Medication history" className="rounded-xl border bg-card px-4">
        {empty ? <EmptyState compact description={empty} /> : <ListSkeleton className="py-4" />}
      </section>
    );
  }

  return (
    <section aria-label="Medication history" className="flex flex-col gap-4">
      {data.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((event) => {
        const { day, time } = formatDayAndTime(new Date(event.at), now);
        return (
          <article key={event.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
            <p className="type-caption text-fg-caption">
              {[event.by, `${day}, ${time}`].filter(Boolean).join(" · ")}
            </p>
            <RecordEventDetails id={event.id} type={event.type} />
          </article>
        );
      })}
      {data.length > PAGE_SIZE && (
        <TablePagination
          page={page}
          pageSize={PAGE_SIZE}
          total={data.length}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}
