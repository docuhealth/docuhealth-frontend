import { isAxiosError } from "axios";
import { z } from "zod";
import { fullName, optionalText, text } from "@/lib/staff-profile";

// Clinical shapes several dashboards read the same way (pharmacy, doctor, nurse): vital signs,
// how a drug is taken, and who did something.

/** Someone named on a record (`*_by_info`, `staff_info`): "Dr. Tola Bello" for a doctor. */
export const personSchema = z
  .object({ firstname: text, lastname: text, role: optionalText })
  .nullish()
  .transform((info) => {
    const name = info && fullName(info.firstname, info.lastname);
    if (!name) return null;
    return info.role === "doctor" ? `Dr. ${name}` : name;
  });

/** Who holds a check-in or a task: their staff sqid. */
export type Holder = { id: string; name: string | null };

/**
 * The staff member holding a check-in (`reserved_by`, `claimed_by`) or a task (`claimed_by_info`):
 * their sqid, to tell if it's the signed-in one, and their name.
 */
export const holderSchema = z
  .object({ sqid: z.string(), firstname: text, lastname: text })
  .nullish()
  .transform((info): Holder | null =>
    info ? { id: info.sqid, name: fullName(info.firstname, info.lastname) || null } : null,
  );

const frequencyLabels: Record<string, string> = {
  stat: "Immediately (stat)",
  once: "Once",
  od: "Once daily",
  bd: "Twice daily",
  tds: "Three times daily",
  qid: "Four times daily",
  prn: "As needed",
  mane: "Every morning",
  nocte: "Every night",
  alt_days: "Every other day",
  weekly: "Weekly",
  monthly: "Monthly",
};

/** A drug's frequency code in words: "tds" → "Three times daily", "q6h" → "Every 6 hours". */
export function frequencyOf(code: string | null | undefined) {
  if (!code) return null;
  const hourly = /^q(\d+)h$/.exec(code);
  if (hourly) return hourly[1] === "1" ? "Every hour" : `Every ${hourly[1]} hours`;
  return frequencyLabels[code] ?? code;
}

/** `{value: 3, rate: "days"}` or `{value: 1, rate: "Month"}` → "3 days", "1 month". */
export function durationOf(duration: { value: number; rate: string } | null | undefined) {
  if (!duration) return null;
  const unit = duration.rate.toLowerCase().replace(/s$/, "");
  return `${duration.value} ${duration.value === 1 ? unit : `${unit}s`}`;
}

/** `ValueRate`, as drug records send it. */
export const durationSchema = z.object({ value: z.coerce.number(), rate: text }).nullish();

const reading = z.union([z.string(), z.number()]).nullish();

const vitalLabels = [
  ["blood_pressure", "Blood pressure", ""],
  ["temp", "Temperature", " °C"],
  ["heart_rate", "Heart rate", " bpm"],
  ["resp_rate", "Respiratory rate", " /min"],
  ["spo2", "SpO₂", "%"],
  ["height", "Height", " cm"],
  ["weight", "Weight", " kg"],
  ["bmi", "BMI", ""],
  ["pain_score", "Pain score", " /10"],
] as const;

export type VitalSigns = {
  at: string;
  readings: { label: string; value: string }[];
  /** What the nurse wrote with the readings, or null. */
  notes: string | null;
};

/**
 * A blood pressure as "120/80": from `systolic` and `diastolic` (19 Dec handoff), else the old
 * text, kept on rows that couldn't be split (it's going away).
 */
export function bloodPressureText(vitals: {
  systolic?: string | number | null;
  diastolic?: string | number | null;
  blood_pressure?: string | number | null;
}) {
  if (vitals.systolic != null && vitals.diastolic != null) {
    return `${vitals.systolic}/${vitals.diastolic}`;
  }
  return vitals.blood_pressure == null || vitals.blood_pressure === ""
    ? null
    : String(vitals.blood_pressure);
}

/**
 * `VitalSignsRead`: one set of vital signs, as label and value, leaving out what wasn't taken, and
 * the notes written with them.
 */
export const vitalSignsSchema = z
  .object({
    created_at: z.iso.datetime({ offset: true }),
    systolic: reading,
    diastolic: reading,
    blood_pressure: reading,
    temp: reading,
    heart_rate: reading,
    resp_rate: reading,
    spo2: reading,
    height: reading,
    weight: reading,
    bmi: reading,
    pain_score: reading,
    notes: z.string().nullish().catch(null),
  })
  .transform((vitals): VitalSigns => ({
    at: vitals.created_at,
    notes: vitals.notes?.trim() || null,
    readings: vitalLabels.flatMap(([key, label, unit]) => {
      const value = key === "blood_pressure" ? bloodPressureText(vitals) : vitals[key];
      return value == null || value === "" ? [] : [{ label, value: `${value}${unit}` }];
    }),
  }));

/** A note field as text: lists one item per line; blank when there's nothing. */
export const noteText = z
  .union([z.string(), z.array(z.unknown())])
  .nullish()
  .transform((value) => {
    if (!value) return "";
    if (Array.isArray(value)) {
      return value
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean)
        .join("\n");
    }
    return value.trim();
  });

/** A SOAP (encounter) note's sections after the complaint and diagnosis, in order. */
export const soapSectionLabels = [
  ["history_of_complain", "History of the complaint"],
  ["past_med_history", "Past medical history"],
  ["drug_history_allergies", "Drug history and allergies"],
  ["family_history", "Family history"],
  ["social_history", "Social history"],
  ["other_history", "Other history"],
  ["review", "Review of systems"],
  ["general_exam", "General examination"],
  ["systemic_exam", "Systemic examination"],
  ["bedside_tests", "Bedside tests"],
  ["investigations", "Investigations"],
  ["differential_diagnosis", "Differential diagnosis"],
  ["problems_list", "Problems"],
  ["treatment_plan", "Treatment plan"],
  ["care_instructions", "Care instructions"],
  ["patient_education", "Patient education"],
  ["referred_hosp", "Referred to"],
] as const;

/**
 * The API refused a nurse's task because the admission's nursing admission note isn't written
 * yet. TODO(api): the refusal isn't documented, so it's told by its code or its words.
 */
export function needsAdmissionNote(error: unknown) {
  if (!isAxiosError(error)) return false;
  const text = JSON.stringify(error.response?.data ?? "").toLowerCase();
  return /admission[ _-]?note/.test(text);
}
