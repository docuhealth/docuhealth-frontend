import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { useChangeCarePlan } from "@/features/clinical/api/care-plan-writes";
import type { CarePlan } from "@/features/clinical/api/notes";
import { CarePlanFieldsDialog } from "@/features/clinical/components/care-plan-fields-dialog";
import { CarePlanProblemCard } from "@/features/clinical/components/care-plan-problem-card";
import { planFields, problemFields } from "@/features/clinical/lib/care-plan-fields";
import {
  isPlanOpen,
  type PlanStatus,
  planStatusLabels,
  planStatusTones,
  statusWord,
} from "@/features/clinical/lib/care-plans";
import { getErrorMessage } from "@/lib/api";

/**
 * A care plan opened on the Notes tab: its status, then each problem with its goals and
 * interventions. With `editable` (the nurse), a plan still running can be renamed, put on hold or
 * completed, and given more problems; its parts have their own actions. A completed or ended plan
 * only shows.
 */
export function CarePlanView({ plan, editable }: { plan: CarePlan; editable: boolean }) {
  const change = useChangeCarePlan();
  const [dialog, setDialog] = useState<"edit" | "add-problem" | null>(null);
  const close = () => setDialog(null);
  const canChange = editable && isPlanOpen(plan.status);

  const save = (request: Parameters<typeof change.mutate>[0], done: string) =>
    change.mutate(request, {
      onSuccess: () => {
        toast.success(done);
        close();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <div className="flex flex-col gap-3 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusPill tone={planStatusTones[plan.status as PlanStatus] ?? "neutral"}>
          {statusWord(planStatusLabels, plan.status)}
        </StatusPill>
        {canChange && (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3 type-body-sm-medium"
              onClick={() => setDialog("edit")}
            >
              <PencilSimpleIcon data-icon="inline-start" />
              Edit plan
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3 type-body-sm-medium text-primary"
              onClick={() => setDialog("add-problem")}
            >
              <PlusIcon data-icon="inline-start" />
              Add problem
            </Button>
          </div>
        )}
      </div>
      {editable && !isPlanOpen(plan.status) && (
        <p className="type-caption text-fg-caption">
          This plan has finished, so it can’t be changed or evaluated.
        </p>
      )}

      {plan.problems.length ? (
        plan.problems.map((problem) => (
          <CarePlanProblemCard key={problem.id} problem={problem} editable={canChange} />
        ))
      ) : (
        <p className="type-body-sm-regular text-fg-caption">No problems on this plan.</p>
      )}

      <CarePlanFieldsDialog
        open={dialog === "edit"}
        onOpenChange={(open) => !open && close()}
        title="Edit plan"
        description="Rename the plan, put it on hold, or mark it completed."
        fields={planFields}
        values={plan}
        pending={change.isPending}
        onSave={(data) => save({ kind: "plan", id: plan.id, data }, "The care plan is updated.")}
      />
      <CarePlanFieldsDialog
        open={dialog === "add-problem"}
        onOpenChange={(open) => !open && close()}
        title="Add problem"
        description={`Another nursing problem on ${plan.name}.`}
        fields={problemFields}
        saveLabel="Add"
        pending={change.isPending}
        onSave={(data) =>
          save(
            {
              kind: "add-problem",
              planId: plan.id,
              data: { ...data, description: data.description! },
            },
            "The problem is added.",
          )
        }
      />
    </div>
  );
}
