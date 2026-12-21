import { describe, expect, it } from "vitest";
import type { Allergy } from "@/features/patient/api/health-records";
import { allergyKindLine, allergyLine, splitAllergies } from "@/features/patient/lib/allergies";

const allergy = (id: string, severity: Allergy["severity"], fields: Partial<Allergy> = {}) =>
  ({
    id,
    name: id,
    kind: "food",
    reaction: "Swelling, trouble breathing",
    severity,
    active: true,
    refuted: false,
    ...fields,
  }) as Allergy;

describe("allergies", () => {
  it("describes an allergy in a row and on its title card", () => {
    expect(allergyLine(allergy("Peanuts", "severe"))).toBe("Food · swelling, trouble breathing");
    expect(allergyLine(allergy("Dust", null, { reaction: null, kind: "environment" }))).toBe(
      "Environmental",
    );
    expect(allergyKindLine(allergy("Penicillin", "moderate", { kind: "medication" }))).toBe(
      "Medicine allergy",
    );
  });

  it("splits active, past and ruled out, the most severe first", () => {
    const { active, past, ruledOut } = splitAllergies([
      allergy("Latex", "mild"),
      allergy("Unknown", null),
      allergy("Old", "severe", { active: false }),
      allergy("Peanuts", "severe"),
      allergy("Shellfish", "mild", { active: false, refuted: true }),
      allergy("Penicillin", "moderate"),
    ]);
    expect(active.map((a) => a.id)).toEqual(["Peanuts", "Penicillin", "Latex", "Unknown"]);
    expect(past.map((a) => a.id)).toEqual(["Old"]);
    expect(ruledOut.map((a) => a.id)).toEqual(["Shellfish"]);
  });
});
