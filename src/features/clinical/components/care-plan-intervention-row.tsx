import { useState } from "react";
import { toast } from "sonner";
import { StatusPill } from "@/components/dashboard/status-pill";
import { useChangeCarePlan } from "@/features/clinical/api/care-plan-writes";
import type { CarePlanIntervention } from "@/features/clinical/api/notes";
import { CarePlanFieldsDialog } from "@/features/clinical/components/care-plan-fields-dialog";
import { CarePlanRowMenu } from "@/features/clinical/components/care-plan-row-menu";
import { interventionFields } from "@/features/clinical/lib/care-plan-fields";
import {
  interventionStatusLabels,
  interventionStatusTones,
  statusWord,
} from "@/features/clinical/lib/care-plans";
import { getErrorMessage } from "@/lib/api";
import { frequencyOf } from "@/lib/clinical";

/** Where an intervention can move next, as menu items: started, done or stopped. */
const moves: [string, string][] = [
  ["in_progress", "Mark started"],
  ["completed", "Mark done"],
  ["discontinued", "Stop it"],
];

/**
 * An intervention: what's done and how often, and its status. On a plan still running it can be
 * marked started, done or stopped, and changed.
 */
export function CarePlanInterventionRow({
  intervention,
  editable,
}: {
  intervention: CarePlanIntervention;
  editable: boolean;
}) {
  const change = useChangeCarePlan();
  const [editing, setEditing] = useState(false);
  const finished = intervention.status === "completed" || intervention.status === "discontinued";
  const save = (data: Record<string, string>, done: string, onDone?: () => void) =>
    change.mutate(
      { kind: "intervention", id: intervention.id, data },
      {
        onSuccess: () => {
          toast.success(done);
          onDone?.();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );

  return (
    <li className="flex items-start gap-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-body-sm-regular text-fg-heading">{intervention.description}</span>
        {intervention.frequency && (
          <span className="type-caption text-fg-caption">
            {frequencyOf(intervention.frequency)}
          </span>
        )}
      </div>
      <StatusPill tone={interventionStatusTones[intervention.status] ?? "neutral"}>
        {statusWord(interventionStatusLabels, intervention.status)}
      </StatusPill>
      <CarePlanRowMenu
        label={`Intervention actions: ${intervention.description}`}
        items={
          editable
            ? [
                ...(finished
                  ? []
                  : moves
                      .filter(([status]) => status !== intervention.status)
                      .map(([status, label]) => ({
                        label,
                        onSelect: () =>
                          save(
                            { status },
                            `The intervention is ${statusWord(interventionStatusLabels, status)?.toLowerCase()}.`,
                          ),
                      }))),
                { label: "Edit intervention", onSelect: () => setEditing(true) },
              ]
            : []
        }
      />

      <CarePlanFieldsDialog
        open={editing}
        onOpenChange={setEditing}
        title="Edit intervention"
        description="What’s done for the problem, and how often."
        fields={interventionFields}
        values={intervention}
        pending={change.isPending}
        onSave={(data) => save(data, "The intervention is updated.", () => setEditing(false))}
      />
    </li>
  );
}
