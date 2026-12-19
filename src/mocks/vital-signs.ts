import { HttpResponse } from "msw";

// How the API checks a `vital_signs` block since the 19 Dec handoff: blood pressure is
// `systolic` and `diastolic` (both or neither, the first the higher); the old `blood_pressure`
// text is ignored, not refused; each reading has limits.

const limits: Record<string, [number, number]> = {
  temp: [25, 45],
  resp_rate: [4, 80],
  height: [20, 250],
  weight: [0.3, 500],
  heart_rate: [20, 300],
  systolic: [50, 300],
  diastolic: [20, 200],
  spo2: [0, 100],
  pain_score: [0, 10],
};

/** A 400 for a `vital_signs` block the API would refuse (nested under `nest` when given), or null. */
export function vitalsRefusal(vitals: Record<string, unknown> | undefined, nest?: string) {
  const refuse = (field: string, message: string) =>
    HttpResponse.json(nest ? { [nest]: { [field]: [message] } } : { [field]: [message] }, {
      status: 400,
    });
  const given = Object.entries(vitals ?? {}).filter(
    ([key, value]) => key in limits && value != null && value !== "",
  );
  if (!given.length)
    return refuse("non_field_errors", "At least one vital sign value is required.");
  const { systolic, diastolic } = vitals ?? {};
  if (systolic != null && diastolic == null) return refuse("diastolic", "This field is required.");
  if (diastolic != null && systolic == null) return refuse("systolic", "This field is required.");
  if (systolic != null && Number(systolic) <= Number(diastolic)) {
    return refuse("diastolic", "Diastolic must be lower than systolic.");
  }
  for (const [key, value] of given) {
    const [min, max] = limits[key]!;
    if (Number(value) < min || Number(value) > max) {
      return refuse(key, `Ensure this value is between ${min} and ${max}.`);
    }
  }
  return null;
}

/** The block as saved: the old text dropped, as the API does. */
export function savedVitals(vitals: Record<string, unknown> | undefined) {
  const { blood_pressure: _ignored, ...rest } = vitals ?? {};
  return rest;
}
