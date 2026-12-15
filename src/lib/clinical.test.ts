import { describe, expect, it } from "vitest";
import { vitalSignsSchema } from "@/lib/clinical";

describe("vital signs", () => {
  it("keeps the readings that were taken, and the notes written with them", () => {
    const vitals = vitalSignsSchema.parse({
      created_at: "2026-12-15T09:30:00+01:00",
      blood_pressure: "120/80",
      temp: 36.7,
      heart_rate: null,
      notes: "  Taken after the evening dose ",
    });
    expect(vitals.readings).toEqual([
      { label: "Blood pressure", value: "120/80" },
      { label: "Temperature", value: "36.7 °C" },
    ]);
    expect(vitals.notes).toBe("Taken after the evening dose");
  });

  it("has no notes when none were written", () => {
    expect(
      vitalSignsSchema.parse({ created_at: "2026-12-15T09:30:00+01:00", notes: "" }).notes,
    ).toBeNull();
  });
});
