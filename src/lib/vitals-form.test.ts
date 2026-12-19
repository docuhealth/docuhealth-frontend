import { describe, expect, it } from "vitest";
import { emptyVitals, formKeysOf, toVitalSignsWrite, vitalsFormSchema } from "@/lib/vitals-form";

const full = {
  ...emptyVitals,
  systolic: "120",
  diastolic: "80",
  temp: "36.8",
  heart_rate: "72",
  resp_rate: "16",
};
const errorsOf = (values: Partial<typeof full>, core = true) => {
  const result = vitalsFormSchema(core).safeParse({ ...full, ...values });
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe("vitalsFormSchema", () => {
  it("takes blood pressure as two numbers and sends them, not the old text", () => {
    expect(errorsOf({})).toEqual({});
    const body = toVitalSignsWrite(vitalsFormSchema().parse(full));
    expect(body).toMatchObject({ systolic: 120, diastolic: 80 });
    expect(body).not.toHaveProperty("blood_pressure");
  });

  it("needs only blood pressure and temperature; every other reading is optional", () => {
    expect(errorsOf({ heart_rate: "", resp_rate: "" })).toEqual({});
    expect(errorsOf({ systolic: "", diastolic: "", temp: "" })).toEqual({
      systolic: "Enter the systolic pressure",
      diastolic: "Enter the diastolic pressure",
      temp: "Enter the temperature (°C)",
    });
    const body = toVitalSignsWrite(
      vitalsFormSchema().parse({ ...full, heart_rate: "", resp_rate: "" }),
    );
    expect(body).toMatchObject({ heart_rate: undefined, resp_rate: undefined });
  });

  it("needs both pressures or neither, the systolic the higher", () => {
    expect(errorsOf({ systolic: "", diastolic: "" }, false)).toEqual({});
    expect(errorsOf({ diastolic: "" }, false)).toEqual({
      diastolic: "Enter the diastolic pressure too",
    });
    expect(errorsOf({ systolic: "" }, false)).toEqual({
      systolic: "Enter the systolic pressure too",
    });
    expect(errorsOf({ systolic: "80", diastolic: "90" })).toEqual({
      diastolic: "The diastolic pressure should be lower than the systolic",
    });
  });

  it("keeps each reading within the API's limits", () => {
    expect(errorsOf({ temp: "98.6" })).toHaveProperty("temp");
    expect(errorsOf({ temp: "25" })).toEqual({});
    expect(errorsOf({ heart_rate: "301" })).toHaveProperty("heart_rate");
    expect(errorsOf({ systolic: "310" })).toHaveProperty("systolic");
    expect(errorsOf({ weight: "0.3" })).toEqual({});
    expect(errorsOf({ weight: "0.2" })).toHaveProperty("weight");
    expect(errorsOf({ height: "19" })).toHaveProperty("height");
  });

  it("asks a blood pressure task for both numbers", () => {
    expect(formKeysOf("blood_pressure")).toEqual(["systolic", "diastolic"]);
    expect(formKeysOf("temp")).toEqual(["temp"]);
  });
});
