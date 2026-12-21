import { useState } from "react";
import { toast } from "sonner";
import { StatusPill } from "@/components/dashboard/status-pill";
import { useChangeCarePlan } from "@/features/clinical/api/care-plan-writes";
import type { CarePlanGoal } from "@/features/clinical/api/notes";
import { CarePlanEvaluateDialog } from "@/features/clinical/components/care-plan-evaluate-dialog";
import { CarePlanFieldsDialog } from "@/features/clinical/components/care-plan-fields-dialog";
import { CarePlanGoalHistoryDialog } from "@/features/clinical/components/care-plan-goal-history-dialog";
import { CarePlanRowMenu } from "@/features/clinical/components/care-plan-row-menu";
import { goalFields } from "@/features/clinical/lib/care-plan-fields";
import { goalStatusLabels, goalStatusTones, statusWord } from "@/features/clinical/lib/care-plans";
import { getErrorMessage } from "@/lib/api";
import { formatDay } from "@/lib/format";

/**
 * A goal: what it is, its target and timeframe, when it was last evaluated, and its status. Its
 * evaluations can always be read; on a plan still running it can be evaluated and changed.
 */
export function CarePlanGoalRow({ goal, editable }: { goal: CarePlanGoal; editable: boolean }) {
  const change = useChangeCarePlan();
  const [dialog, setDialog] = useState<"evaluate" | "edit" | "history" | null>(null);
  const close = () => setDialog(null);
  const evaluated = goal.lastEvaluatedAt
    ? `Evaluated ${formatDay(new Date(goal.lastEvaluatedAt))}${goal.lastEvaluatedBy ? ` by ${goal.lastEvaluatedBy}` : ""}`
    : null;

  return (
    <li className="flex items-start gap-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-body-sm-regular text-fg-heading">{goal.description}</span>
        <span className="type-caption text-fg-caption">
          {[goal.target, goal.timeframe, evaluated].filter(Boolean).join(" · ") ||
            "Not evaluated yet"}
        </span>
      </div>
      <StatusPill tone={goalStatusTones[goal.status] ?? "neutral"}>
        {statusWord(goalStatusLabels, goal.status)}
      </StatusPill>
      <CarePlanRowMenu
        label={`Goal actions: ${goal.description}`}
        items={[
          ...(editable
            ? [
                { label: "Evaluate", onSelect: () => setDialog("evaluate") },
                { label: "Edit goal", onSelect: () => setDialog("edit") },
              ]
            : []),
          { label: "Evaluations", onSelect: () => setDialog("history") },
        ]}
      />

      {dialog === "evaluate" && <CarePlanEvaluateDialog goal={goal} onClose={close} />}
      {dialog === "history" && <CarePlanGoalHistoryDialog goal={goal} onClose={close} />}
      <CarePlanFieldsDialog
        open={dialog === "edit"}
        onOpenChange={(open) => !open && close()}
        title="Edit goal"
        description="Its status changes only when you evaluate it."
        fields={goalFields}
        values={goal}
        pending={change.isPending}
        onSave={(data) =>
          change.mutate(
            { kind: "goal", id: goal.id, data },
            {
              onSuccess: () => {
                toast.success("The goal is updated.");
                close();
              },
              onError: (error) => toast.error(getErrorMessage(error)),
            },
          )
        }
      />
    </li>
  );
}
