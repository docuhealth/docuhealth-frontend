import { z } from "zod";
import type { VitalParameter } from "@/lib/care-tasks";

// The vital signs form every clinical screen shares (a nurse's assessment, a doctor's vitals
// request processed, an inpatient's vitals, an admission note): what's typed, how it's checked,
// and the `VitalSignsWrite` it becomes.

/** A number typed in a box, between `min` and `max`; "" when left out (if `required` is false). */
const reading = (label: string, min: number, max: number, required: boolean, integer = false) =>
  z
    .string()
    .trim()
    .refine((value) => !required || value !== "", `Enter the ${label}`)
    .refine(
      (value) => value === "" || Number.isFinite(Number(value)),
      `Enter the ${label} as a number`,
    )
    .refine(
      (value) => value === "" || !integer || Number.isInteger(Number(value)),
      `Enter the ${label} as a whole number`,
    )
    .refine(
      (value) => value === "" || (Number(value) >= min && Number(value) <= max),
      `The ${label} should be between ${min} and ${max}`,
    );

/**
 * The form's vitals, within the API's limits (19 Dec handoff). Blood pressure is two whole numbers,
 * systolic over diastolic, both or neither, the first the higher; the API no longer takes
 * "120/80" (it would drop it without a word). Blood pressure and temperature are needed for a full
 * set (`core`); every other reading is optional, taken when there's a reason to.
 */
export const vitalsFormSchema = (core = true) =>
  z
    .object({
      systolic: reading("systolic pressure", 50, 300, core, true),
      diastolic: reading("diastolic pressure", 20, 200, core, true),
      temp: reading("temperature (°C)", 25, 45, core),
      heart_rate: reading("heart rate", 20, 300, false, true),
      resp_rate: reading("respiratory rate", 4, 80, false, true),
      spo2: reading("SpO₂", 0, 100, false, true),
      height: reading("height", 20, 250, false),
      weight: reading("weight", 0.3, 500, false),
      pain_score: reading("pain score", 0, 10, false, true),
    })
    .superRefine(({ systolic, diastolic }, context) => {
      if (systolic && !diastolic) {
        context.addIssue({
          code: "custom",
          path: ["diastolic"],
          message: "Enter the diastolic pressure too",
        });
      } else if (diastolic && !systolic) {
        context.addIssue({
          code: "custom",
          path: ["systolic"],
          message: "Enter the systolic pressure too",
        });
      } else if (systolic && diastolic && Number(systolic) <= Number(diastolic)) {
        context.addIssue({
          code: "custom",
          path: ["diastolic"],
          message: "The diastolic pressure should be lower than the systolic",
        });
      }
    });
export type VitalsFormValues = z.infer<ReturnType<typeof vitalsFormSchema>>;
export type VitalsFormKey = keyof VitalsFormValues;

export const emptyVitals: VitalsFormValues = {
  systolic: "",
  diastolic: "",
  temp: "",
  heart_rate: "",
  resp_rate: "",
  spo2: "",
  height: "",
  weight: "",
  pain_score: "",
};

/** The boxes a full set can't leave empty: blood pressure and temperature. */
export const requiredVitals: VitalsFormKey[] = ["systolic", "diastolic", "temp"];

/**
 * A vital sign as a care task names it, as the form's boxes: `blood_pressure` is the two numbers
 * (a task asking for it takes `systolic` and `diastolic`, and a task that doesn't refuses them).
 */
export const formKeysOf = (parameter: VitalParameter): VitalsFormKey[] =>
  parameter === "blood_pressure" ? ["systolic", "diastolic"] : [parameter];

const savedNumber = z.number().nullish().catch(null);

/** Vitals already recorded (`VitalSignsRead`), as the form's boxes, to change them. */
export const savedVitalsSchema = z
  .object({
    systolic: savedNumber,
    diastolic: savedNumber,
    temp: savedNumber,
    heart_rate: savedNumber,
    resp_rate: savedNumber,
    spo2: savedNumber,
    height: savedNumber,
    weight: savedNumber,
    pain_score: savedNumber,
  })
  .transform(
    (saved) =>
      Object.fromEntries(
        (Object.keys(emptyVitals) as VitalsFormKey[]).map((key) => [
          key,
          saved[key] == null ? "" : String(saved[key]),
        ]),
      ) as VitalsFormValues,
  );

/** The form's vitals as `VitalSignsWrite`: numbers as numbers, and nothing for what's left out. */
export function toVitalSignsWrite(vitals: VitalsFormValues, notes?: string) {
  const number = (value: string) => (value === "" ? undefined : Number(value));
  return {
    systolic: number(vitals.systolic),
    diastolic: number(vitals.diastolic),
    temp: number(vitals.temp),
    heart_rate: number(vitals.heart_rate),
    resp_rate: number(vitals.resp_rate),
    spo2: number(vitals.spo2),
    height: number(vitals.height),
    weight: number(vitals.weight),
    pain_score: number(vitals.pain_score),
    notes: notes?.trim() || undefined,
  };
}

/** Body mass index from height (cm) and weight (kg), to one decimal; null without both. */
export function bmiOf(height: string, weight: string) {
  const metres = Number(height) / 100;
  const kg = Number(weight);
  if (!height || !weight || !(metres > 0) || !(kg > 0)) return null;
  return Math.round((kg / (metres * metres)) * 10) / 10;
}
