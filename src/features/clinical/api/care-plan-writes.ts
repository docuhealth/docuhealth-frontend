import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { personSchema } from "@/lib/clinical";
import { request } from "@/lib/api";
import { optionalText } from "@/lib/staff-profile";
import { clinicalKeys } from "@/features/clinical/api/queries";
import type { EvaluationAction, Outcome } from "@/features/clinical/lib/care-plans";

// The nurse's changes to a care plan after it's written: renaming it or changing its status,
// adding and changing its problems, goals and interventions, and evaluating goals. A goal's status
// changes only through an evaluation. A finished plan, or a stay that's ending or over, refuses
// every change with a message (on `care_plan` or `admission`), which the toast shows.

const anyResponse = z.unknown();
const base = "/api/records/care-plans";
const at = (path: string, id: string) => path.replace(":id", encodeURIComponent(id));

/** A change to one part of a plan: where it goes and what's sent. Empty text is sent as "". */
type CarePlanChange =
  | { kind: "plan"; id: string; data: { name?: string; status?: string } }
  | { kind: "add-problem"; planId: string; data: { description: string; priority?: string } }
  | {
      kind: "problem";
      id: string;
      data: { description?: string; priority?: string; status?: string };
    }
  | {
      kind: "add-goal";
      problemId: string;
      data: { description: string; target?: string; timeframe?: string; note?: string };
    }
  | {
      kind: "goal";
      id: string;
      data: { description?: string; target?: string; timeframe?: string; note?: string };
    }
  | {
      kind: "add-intervention";
      problemId: string;
      data: { description: string; frequency?: string };
    }
  | {
      kind: "intervention";
      id: string;
      data: { description?: string; frequency?: string; status?: string };
    };

function changeRequest(change: CarePlanChange) {
  switch (change.kind) {
    case "plan":
      return { method: "PATCH", url: at(`${base}/:id`, change.id) };
    case "add-problem":
      return { method: "POST", url: at(`${base}/:id/problems`, change.planId) };
    case "problem":
      return { method: "PATCH", url: at(`${base}/problems/:id`, change.id) };
    case "add-goal":
      return { method: "POST", url: at(`${base}/problems/:id/goals`, change.problemId) };
    case "goal":
      return { method: "PATCH", url: at(`${base}/goals/:id`, change.id) };
    case "add-intervention":
      return { method: "POST", url: at(`${base}/problems/:id/interventions`, change.problemId) };
    case "intervention":
      return { method: "PATCH", url: at(`${base}/interventions/:id`, change.id) };
  }
}

function useCarePlanChanged() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: clinicalKeys.all });
}

/** Any change to a plan or one of its parts. */
export function useChangeCarePlan() {
  return useMutation({
    mutationFn: (change: CarePlanChange) =>
      request(anyResponse, { ...changeRequest(change), data: change.data }),
    onSuccess: useCarePlanChanged(),
  });
}

/** Evaluate a goal: what was found (it becomes the goal's status), what's next, and a note. */
export function useEvaluateGoal() {
  return useMutation({
    mutationFn: ({
      goalId,
      ...evaluation
    }: {
      goalId: string;
      outcome: Outcome;
      action: EvaluationAction;
      note: string;
    }) =>
      request(anyResponse, {
        method: "POST",
        url: at(`${base}/goals/:id/evaluations`, goalId),
        data: evaluation,
      }),
    onSuccess: useCarePlanChanged(),
  });
}

/** `CarePlanEvaluationRead`. */
const evaluationSchema = z
  .object({
    sqid: z.string(),
    previous_status: optionalText,
    outcome: z.string(),
    action: optionalText,
    note: optionalText,
    evaluated_by_info: personSchema,
    evaluated_at: z.iso.datetime({ offset: true }),
  })
  .transform((entry) => ({
    id: entry.sqid,
    previousStatus: entry.previous_status ?? null,
    outcome: entry.outcome,
    action: entry.action ?? null,
    note: entry.note ?? null,
    by: entry.evaluated_by_info,
    at: entry.evaluated_at,
  }));

/** A goal's evaluations, newest first. */
export const goalEvaluationsQuery = (goalId: string) =>
  queryOptions({
    queryKey: [...clinicalKeys.all, "goal-evaluations", goalId] as const,
    queryFn: () =>
      request(z.object({ results: z.array(evaluationSchema) }), {
        url: at(`${base}/goals/:id/evaluations`, goalId),
        params: { page: 1, size: 50 },
      }),
    select: (page) => [...page.results].sort((a, b) => b.at.localeCompare(a.at)),
  });
