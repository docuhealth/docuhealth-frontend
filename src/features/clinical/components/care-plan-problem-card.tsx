import { useState } from "react";
import { toast } from "sonner";
import { StatusPill } from "@/components/dashboard/status-pill";
import { useChangeCarePlan } from "@/features/clinical/api/care-plan-writes";
import type { CarePlanProblem } from "@/features/clinical/api/notes";
import { CarePlanFieldsDialog } from "@/features/clinical/components/care-plan-fields-dialog";
import { CarePlanGoalRow } from "@/features/clinical/components/care-plan-goal-row";
import { CarePlanInterventionRow } from "@/features/clinical/components/care-plan-intervention-row";
import { CarePlanRowMenu } from "@/features/clinical/components/care-plan-row-menu";
import {
  goalFields,
  interventionFields,
  problemFields,
} from "@/features/clinical/lib/care-plan-fields";
import {
  priorityLabels,
  problemStatusLabels,
  statusWord,
} from "@/features/clinical/lib/care-plans";
import { getErrorMessage } from "@/lib/api";

type Dialog = "edit" | "add-goal" | "add-intervention";

/**
 * A nursing problem: what it is, its priority and status, then its goals and interventions. On a
 * plan still running it can be changed, resolved (or reopened), and given more goals and
 * interventions.
 */
export function CarePlanProblemCard({
  problem,
  editable,
}: {
  problem: CarePlanProblem;
  editable: boolean;
}) {
  const change = useChangeCarePlan();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const resolved = problem.status === "resolved";

  function save(
    request: Parameters<typeof change.mutate>[0],
    done: string,
    onDone: () => void = close,
  ) {
    change.mutate(request, {
      onSuccess: () => {
        toast.success(done);
        onDone();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  const forms = {
    edit: {
      title: "Edit problem",
      description: "The nursing problem and how urgent it is.",
      fields: problemFields,
      values: problem,
      onSave: (data: Record<string, string>) =>
        save({ kind: "problem", id: problem.id, data }, "The problem is updated."),
    },
    "add-goal": {
      title: "Add goal",
      description: `What should happen for: ${problem.description}`,
      fields: goalFields,
      values: undefined,
      onSave: (data: Record<string, string>) =>
        save(
          {
            kind: "add-goal",
            problemId: problem.id,
            data: { ...data, description: data.description! },
          },
          "The goal is added.",
        ),
    },
    "add-intervention": {
      title: "Add intervention",
      description: `What will be done for: ${problem.description}`,
      fields: interventionFields,
      values: undefined,
      onSave: (data: Record<string, string>) =>
        save(
          {
            kind: "add-intervention",
            problemId: problem.id,
            data: { ...data, description: data.description! },
          },
          "The intervention is added.",
        ),
    },
  } satisfies Record<Dialog, unknown>;
  const form = dialog ? forms[dialog] : null;

  return (
    <article className="flex flex-col rounded-lg border px-4 pt-3 pb-1">
      <header className="flex items-start gap-3 border-b pb-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="type-body-sm-medium text-fg-heading">{problem.description}</h4>
          {problem.priority && (
            <span className="type-caption text-fg-caption">
              {statusWord(priorityLabels, problem.priority)} priority
            </span>
          )}
        </div>
        <StatusPill tone={resolved ? "success" : problem.status === "active" ? "info" : "neutral"}>
          {statusWord(problemStatusLabels, problem.status)}
        </StatusPill>
        <CarePlanRowMenu
          label={`Problem actions: ${problem.description}`}
          items={
            editable
              ? [
                  { label: "Add goal", onSelect: () => setDialog("add-goal") },
                  { label: "Add intervention", onSelect: () => setDialog("add-intervention") },
                  { label: "Edit problem", onSelect: () => setDialog("edit") },
                  {
                    label: resolved ? "Reopen" : "Mark resolved",
                    onSelect: () =>
                      save(
                        {
                          kind: "problem",
                          id: problem.id,
                          data: { status: resolved ? "active" : "resolved" },
                        },
                        resolved ? "The problem is reopened." : "The problem is resolved.",
                        () => {},
                      ),
                  },
                ]
              : []
          }
        />
      </header>

      <Section title="Goals" empty="No goals yet.">
        {problem.goals.map((goal) => (
          <CarePlanGoalRow key={goal.id} goal={goal} editable={editable} />
        ))}
      </Section>
      <Section title="Interventions" empty="No interventions yet.">
        {problem.interventions.map((step) => (
          <CarePlanInterventionRow key={step.id} intervention={step} editable={editable} />
        ))}
      </Section>

      <CarePlanFieldsDialog
        open={!!form}
        onOpenChange={(open) => !open && close()}
        title={form?.title ?? ""}
        description={form?.description ?? ""}
        fields={form?.fields ?? []}
        values={form?.values}
        saveLabel={dialog === "edit" ? "Save" : "Add"}
        pending={change.isPending}
        onSave={(data) => form?.onSave(data)}
      />
    </article>
  );
}

function Section({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section className="flex flex-col pt-3" aria-label={title}>
      <h5 className="type-caption-medium text-fg-caption">{title}</h5>
      {children.length ? (
        <ul className="flex flex-col divide-y">{children}</ul>
      ) : (
        <p className="py-2.5 type-body-sm-regular text-fg-caption">{empty}</p>
      )}
    </section>
  );
}
