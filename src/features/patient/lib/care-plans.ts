import type {
  CarePlan,
  CarePlanGoal,
  CarePlanIntervention,
} from "@/features/patient/api/health-records";
import { dated } from "@/features/patient/lib/dated";

const statuses: Record<CarePlan["status"], string> = {
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  // Ended early, e.g. at discharge.
  revoked: "Stopped",
};

/** "Active", "On hold", "Completed", "Stopped". */
export const planStatusLabel = (plan: CarePlan) => statuses[plan.status];

/** Plans still running (active or on hold), and ones that ended (completed or stopped). */
export function splitPlans(plans: CarePlan[]) {
  const running = (plan: CarePlan) => plan.status === "active" || plan.status === "on_hold";
  return {
    active: plans.filter(running),
    ended: plans.filter((plan) => !running(plan)),
  };
}

/** A row's line: "ABC Hospital · Started 15 Oct 2026", or "LUTH · Ended 30 Aug 2026". */
export function planLine(plan: CarePlan) {
  const when = plan.endedAt ? `Ended ${dated(plan.endedAt)}` : `Started ${dated(plan.startedAt)}`;
  return [plan.facility, when].filter(Boolean).join(" · ");
}

const goalStatuses: Record<CarePlanGoal["status"], { label: string; tone: GoalTone }> = {
  in_progress: { label: "In progress", tone: "info" },
  improving: { label: "Improving", tone: "info" },
  met: { label: "Met", tone: "success" },
  partially_met: { label: "Partly met", tone: "warning" },
  not_met: { label: "Not met", tone: "warning" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};
type GoalTone = "info" | "success" | "warning" | "neutral";

/** A goal's state as the nurse last judged it: "Improving", "Met", "Withdrawn"… */
export const goalStatus = (goal: CarePlanGoal) => goalStatuses[goal.status];

/** Under a goal: "Under 130/80 mmHg · within 3 months · Checked 20 Dec 2026". */
export const goalLine = (goal: CarePlanGoal) =>
  [
    goal.target,
    goal.timeframe && `within ${goal.timeframe}`,
    goal.lastCheckedAt && `Checked ${dated(goal.lastCheckedAt)}`,
  ]
    .filter(Boolean)
    .join(" · ") || null;

const interventionStatuses: Record<CarePlanIntervention["status"], string> = {
  not_started: "Not started",
  in_progress: "Ongoing",
  completed: "Done",
  discontinued: "Stopped",
};

/** "Not started", "Ongoing", "Done", "Stopped". */
export const interventionStatus = (intervention: CarePlanIntervention) =>
  interventionStatuses[intervention.status];
