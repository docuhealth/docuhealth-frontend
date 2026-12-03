import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { Accordion } from "@/components/ui/accordion";
import { patientHandoversQuery } from "@/features/clinical/api/handovers";
import { HandoverItem } from "@/features/clinical/components/handover-item";

/**
 * The doctors' handovers about one patient, newest first, each marked Sent or Received from the
 * signed-in doctor's side; each opens to what was handed over.
 */
export function PatientHandovers({ hin, myId }: { hin: string; myId: string }) {
  const { data, isError } = useQuery(patientHandoversQuery(hin));
  // When the page opened, for "Today" and "Yesterday".
  const [now] = useState(() => new Date());

  const empty = isError
    ? "We couldn’t load the handovers. Try again in a moment."
    : data?.length === 0 && "No handovers for this patient yet.";

  return (
    <section aria-label="Handovers" className="rounded-xl border bg-card px-4 py-3">
      <h2 className="pb-2 type-h5">Handovers</h2>
      {empty || !data ? (
        empty ? (
          <EmptyState compact description={empty} />
        ) : (
          <ListSkeleton className="py-4" />
        )
      ) : (
        <Accordion type="multiple" className="flex flex-col border-t">
          {data.map((handover) => (
            <HandoverItem
              key={handover.id}
              handover={handover}
              sent={handover.fromId === myId}
              marked
              now={now}
            />
          ))}
        </Accordion>
      )}
    </section>
  );
}
