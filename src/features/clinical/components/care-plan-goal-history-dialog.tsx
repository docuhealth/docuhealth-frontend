import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StatusPill } from "@/components/dashboard/status-pill";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { goalEvaluationsQuery } from "@/features/clinical/api/care-plan-writes";
import type { CarePlanGoal } from "@/features/clinical/api/notes";
import {
  evaluationActionLabels,
  goalStatusTones,
  outcomeLabels,
  statusWord,
} from "@/features/clinical/lib/care-plans";
import { formatDayAndTime } from "@/lib/format";

/** A goal's evaluations, newest first: what was found, what's next, the note, who and when. */
export function CarePlanGoalHistoryDialog({
  goal,
  onClose,
}: {
  goal: CarePlanGoal;
  onClose: () => void;
}) {
  const { data, isError } = useQuery(goalEvaluationsQuery(goal.id));
  const [now] = useState(() => new Date());

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogHeader title="Evaluations" description={goal.description} />
      <FormDialogBody>
        {isError ? (
          <EmptyState compact description="We couldn’t load the evaluations. Try again." />
        ) : !data ? (
          <ListSkeleton />
        ) : data.length === 0 ? (
          <EmptyState compact description="This goal hasn’t been evaluated yet." />
        ) : (
          <ol className="flex flex-col divide-y rounded-lg border">
            {data.map((entry) => {
              const { day, time } = formatDayAndTime(new Date(entry.at), now);
              return (
                <li key={entry.id} className="flex flex-col gap-1.5 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={goalStatusTones[entry.outcome] ?? "neutral"}>
                      {statusWord(outcomeLabels, entry.outcome)}
                    </StatusPill>
                    {entry.action && (
                      <span className="type-caption text-fg-caption">
                        {statusWord(evaluationActionLabels, entry.action)}
                      </span>
                    )}
                  </div>
                  {entry.note && (
                    <p className="type-body-sm-regular whitespace-pre-line text-fg-heading">
                      {entry.note}
                    </p>
                  )}
                  <p className="type-caption text-fg-caption">
                    {[entry.by, `${day}, ${time}`].filter(Boolean).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </FormDialogBody>
      <FormDialogFooter closeLabel="Close" />
    </FormDialog>
  );
}
