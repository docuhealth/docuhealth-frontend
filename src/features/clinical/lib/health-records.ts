import type {
  HealthRecordKind,
  StaffAllergy,
  StaffBloodGroup,
  StaffCondition,
  StaffGenotype,
} from "@/features/clinical/api/health-records";
import type { FormField } from "@/features/clinical/lib/form-fields";

// Each kind of health record on the visit's Health record tab: its words and form boxes.

type Tone = "warning" | "success" | "info" | "neutral" | "error";

/** Whether a doctor has decided on a row. A nurse's entry starts unconfirmed. */
export const verificationLabels = {
  unconfirmed: "Unconfirmed",
  presumed: "Likely",
  confirmed: "Confirmed",
  refuted: "Ruled out",
} as const;

export const verificationTones: Record<keyof typeof verificationLabels, Tone> = {
  unconfirmed: "warning",
  presumed: "info",
  confirmed: "success",
  refuted: "neutral",
};

/** The doctor's choices on a row, as menu items; "Likely" is for allergies only. */
export const reviewChoices = [
  ["confirmed", "Confirm"],
  ["presumed", "Mark as likely"],
  ["refuted", "Rule out"],
] as const;

const allergyCategoryLabels = {
  medication: "Medication",
  food: "Food",
  environment: "Environment",
  biologic: "Biologic",
  other: "Other",
} as const;

const severityLabels = { mild: "Mild", moderate: "Moderate", severe: "Severe" } as const;

const allergyStatusLabels = {
  active: "Active",
  inactive: "Inactive",
  resolved: "Resolved",
} as const;

const conditionStatusLabels = {
  active: "Active",
  recurrence: "Came back",
  remission: "In remission",
  resolved: "Resolved",
} as const;

const bloodGroups = { A: "A", B: "B", AB: "AB", O: "O" };
const rhesus = { positive: "Positive (+)", negative: "Negative (−)" };
const genotypes = { AA: "AA", AS: "AS", AC: "AC", SS: "SS", SC: "SC", CC: "CC" };

/** What each kind is called, and the boxes its add and correct forms ask for. */
export const healthRecordKinds: Record<
  HealthRecordKind,
  { title: string; one: string; empty: string; fields: FormField[]; reviews: string[] }
> = {
  allergies: {
    title: "Allergies",
    one: "allergy",
    empty: "No allergies recorded.",
    reviews: ["confirmed", "presumed", "refuted"],
    fields: [
      { name: "allergen", label: "Allergen", placeholder: "e.g. Penicillin", required: true },
      {
        name: "category",
        label: "Kind",
        kind: "select",
        options: allergyCategoryLabels,
        required: true,
      },
      { name: "reaction", label: "Reaction", placeholder: "e.g. Rash, swelling" },
      { name: "severity", label: "Severity", kind: "select", options: severityLabels },
      { name: "clinical_status", label: "Status", kind: "select", options: allergyStatusLabels },
      { name: "onset_date", label: "First noticed", kind: "date" },
      { name: "notes", label: "Notes", kind: "textarea" },
    ],
  },
  conditions: {
    title: "Conditions",
    one: "condition",
    empty: "No conditions recorded.",
    reviews: ["confirmed", "refuted"],
    fields: [
      { name: "name", label: "Condition", placeholder: "e.g. Hypertension", required: true },
      { name: "severity", label: "Severity", kind: "select", options: severityLabels },
      { name: "clinical_status", label: "Status", kind: "select", options: conditionStatusLabels },
      { name: "onset_date", label: "Started", kind: "date" },
      { name: "abatement_date", label: "Ended", kind: "date" },
      { name: "body_site", label: "Body site", placeholder: "e.g. Left knee" },
      { name: "notes", label: "Notes", kind: "textarea" },
    ],
  },
  "blood-groups": {
    title: "Blood group",
    one: "blood group",
    empty: "No blood group recorded.",
    reviews: ["confirmed", "refuted"],
    fields: [
      {
        name: "blood_group",
        label: "Blood group",
        kind: "select",
        options: bloodGroups,
        required: true,
      },
      { name: "rhesus", label: "Rhesus", kind: "select", options: rhesus, required: true },
    ],
  },
  genotypes: {
    title: "Genotype",
    one: "genotype",
    empty: "No genotype recorded.",
    reviews: ["confirmed", "refuted"],
    fields: [
      { name: "genotype", label: "Genotype", kind: "select", options: genotypes, required: true },
      { name: "test_source", label: "Tested at", placeholder: "e.g. LUTH lab, 2019" },
    ],
  },
};

/**
 * A form's boxes as the API takes them: an empty date is sent as null, and an empty choice isn't
 * sent (the API has no "none" for most).
 */
export function recordBody(fields: FormField[], values: Record<string, string>) {
  const body: Record<string, string | null> = {};
  for (const field of fields) {
    const value = values[field.name] ?? "";
    if (field.kind === "date") body[field.name] = value || null;
    else if (field.kind === "select" && !value) continue;
    else body[field.name] = value;
  }
  return body;
}

export type AnyRecord =
  | ({ kind: "allergies" } & { row: StaffAllergy })
  | ({ kind: "conditions" } & { row: StaffCondition })
  | ({ kind: "blood-groups" } & { row: StaffBloodGroup })
  | ({ kind: "genotypes" } & { row: StaffGenotype });

/** A row's name and its details line, e.g. "Penicillin" · "Medication · Rash · Severe". */
export function recordSummary({ kind, row }: AnyRecord) {
  const word = (labels: Record<string, string>, value: string | null) =>
    value ? (labels[value] ?? value) : null;
  switch (kind) {
    case "allergies":
      return {
        title: row.name,
        details: [
          word(allergyCategoryLabels, row.kind),
          row.reaction,
          word(severityLabels, row.severity),
          row.status !== "active" ? word(allergyStatusLabels, row.status) : null,
        ],
      };
    case "conditions":
      return {
        title: row.name,
        details: [
          word(conditionStatusLabels, row.status),
          word(severityLabels, row.severity),
          row.bodySite,
        ],
      };
    case "blood-groups":
      return { title: row.value, details: [] };
    case "genotypes":
      return { title: row.value, details: [row.source] };
  }
}

/** A row's values for its correct form, under the API's field names. */
export function recordValues({ kind, row }: AnyRecord): Record<string, string | null> {
  switch (kind) {
    case "allergies":
      return {
        allergen: row.name,
        category: row.kind,
        reaction: row.reaction,
        severity: row.severity,
        clinical_status: row.status,
        onset_date: row.onset,
        notes: row.note,
      };
    case "conditions":
      return {
        name: row.name,
        severity: row.severity,
        clinical_status: row.status,
        onset_date: row.onset,
        abatement_date: row.ended,
        body_site: row.bodySite,
        notes: row.note,
      };
    case "blood-groups":
      return { blood_group: row.group, rhesus: row.rhesus };
    case "genotypes":
      return { genotype: row.value, test_source: row.source ?? null };
  }
}

/** The doctor's diagnosis: for a condition already on the list its name is that condition's. */
export const diagnosisFields = (forCondition: boolean): FormField[] => [
  ...(forCondition
    ? []
    : [{ name: "name", label: "Diagnosis", placeholder: "e.g. Malaria", required: true }]),
  { name: "severity", label: "Severity", kind: "select", options: severityLabels },
  { name: "body_site", label: "Body site", placeholder: "e.g. Left knee" },
  { name: "notes", label: "Notes", kind: "textarea" },
];
