// A care plan's statuses and choices, in words, and which can still be changed.

type Tone = "warning" | "success" | "info" | "neutral" | "error";

export const planStatusLabels = {
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  revoked: "Ended",
} as const;
export type PlanStatus = keyof typeof planStatusLabels;

export const planStatusTones: Record<PlanStatus, Tone> = {
  active: "success",
  on_hold: "warning",
  completed: "info",
  revoked: "neutral",
};

/** A plan that's finished (completed, or ended at discharge) can't be changed or evaluated. */
export const isPlanOpen = (status: string | null) => status === "active" || status === "on_hold";

export const problemStatusLabels = {
  active: "Active",
  resolved: "Resolved",
  inactive: "Inactive",
} as const;

export const priorityLabels = { low: "Low", medium: "Medium", high: "High" } as const;

export const goalStatusLabels = {
  in_progress: "In progress",
  improving: "Improving",
  met: "Met",
  partially_met: "Partly met",
  not_met: "Not met",
  withdrawn: "Withdrawn",
} as const;

export const goalStatusTones: Record<string, Tone> = {
  in_progress: "info",
  improving: "info",
  met: "success",
  partially_met: "warning",
  not_met: "error",
  withdrawn: "neutral",
};

export const interventionStatusLabels = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Done",
  discontinued: "Stopped",
} as const;

export const interventionStatusTones: Record<string, Tone> = {
  not_started: "neutral",
  in_progress: "info",
  completed: "success",
  discontinued: "neutral",
};

/** What a nurse found when evaluating a goal (it becomes the goal's status). */
export const outcomeLabels = {
  improving: "Improving",
  met: "Met",
  partially_met: "Partly met",
  not_met: "Not met",
  withdrawn: "Withdrawn",
} as const;
export type Outcome = keyof typeof outcomeLabels;

/** What happens to the goal next. */
export const evaluationActionLabels = {
  continue: "Keep going",
  revise: "Revise the goal",
} as const;
export type EvaluationAction = keyof typeof evaluationActionLabels;

/** A status code in words from `labels`, else the code tidied ("on_hold" → "On hold"). */
export function statusWord(labels: Record<string, string>, status: string | null | undefined) {
  if (!status) return null;
  return labels[status] ?? status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ");
}
