import type { Allergy, Severity } from "@/features/patient/api/health-records";

const kinds: Record<Allergy["kind"], string> = {
  medication: "Medicine",
  food: "Food",
  environment: "Environmental",
  biologic: "Biologic",
  other: "Other",
};

const severities: Record<Severity, string> = {
  severe: "Severe",
  moderate: "Moderate",
  mild: "Mild",
};

const order: (Severity | null)[] = ["severe", "moderate", "mild", null];

/** "Food", "Medicine" … */
const allergyKind = (allergy: Allergy) => kinds[allergy.kind];

/** "Severe", "Moderate", "Mild". */
export const severityLabel = (severity: Severity) => severities[severity];

/** The title card's line: "Medicine allergy". */
export const allergyKindLine = (allergy: Allergy) => `${allergyKind(allergy)} allergy`;

/** A row's line: "Food · swelling, trouble breathing". */
export function allergyLine(allergy: Allergy) {
  const reaction = allergy.reaction
    ? allergy.reaction.charAt(0).toLowerCase() + allergy.reaction.slice(1)
    : null;
  return reaction ? `${allergyKind(allergy)} · ${reaction}` : allergyKind(allergy);
}

/** Where it came from: the facility, or "Added by you" for the patient's own. */
export const allergySource = (allergy: Allergy) =>
  allergy.addedByPatient ? "Added by you" : allergy.facility;

/**
 * Active, past and ruled-out allergies (a doctor refuted it), the most severe first. A ruled-out
 * one stays off the main lists and tiles.
 */
export function splitAllergies(allergies: Allergy[]) {
  const sorted = allergies.toSorted(
    (a, b) => order.indexOf(a.severity) - order.indexOf(b.severity),
  );
  return {
    active: sorted.filter((allergy) => allergy.active),
    past: sorted.filter((allergy) => !allergy.active && !allergy.refuted),
    ruledOut: sorted.filter((allergy) => allergy.refuted),
  };
}
