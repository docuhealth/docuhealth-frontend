import type { Condition, Severity } from "@/features/patient/api/health-records";
import { formatDay } from "@/lib/format";

// Working out the Conditions screens from the patient's conditions (api/health-records.ts).

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

const statuses: Record<Condition["status"], string> = {
  active: "Active",
  recurrence: "Came back",
  resolved: "Resolved",
  remission: "In remission",
};

/** "Active", "Came back", "Resolved", "In remission", or "Ruled out" when a doctor refuted it. */
export const conditionStatusLabel = (condition: Condition) =>
  condition.refuted ? "Ruled out" : statuses[condition.status];

const severities: Record<Severity, string> = {
  mild: "Mild",
  moderate: "Moderate",
  severe: "Severe",
};

/** "Mild", "Moderate", "Severe". */
export const conditionSeverity = (severity: Severity | null) =>
  severity ? severities[severity] : null;

/**
 * The line under a condition: "Since Nov 2025" while active (from when it started, else when it
 * was recorded), "Ended 3 Jun 2026" once over, else the day it was recorded.
 */
export function conditionLine(condition: Condition) {
  if (condition.active) {
    return `Since ${monthYear.format(new Date(condition.onset ?? condition.at))}`;
  }
  return condition.ended
    ? `Ended ${formatDay(new Date(condition.ended))}`
    : formatDay(new Date(condition.at));
}

/** Where it came from: the facility, or "Added by you" for the patient's own. */
export const conditionSource = (condition: Condition) =>
  condition.addedByPatient ? "Added by you" : condition.facility;
