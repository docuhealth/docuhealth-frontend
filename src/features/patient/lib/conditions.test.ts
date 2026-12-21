import { describe, expect, it } from "vitest";
import type { Condition } from "@/features/patient/api/health-records";
import { conditionLine, conditionStatusLabel } from "@/features/patient/lib/conditions";

const condition = (fields: Partial<Condition>) =>
  ({
    id: "7",
    name: "Malaria",
    status: "active",
    active: true,
    refuted: false,
    onset: null,
    ended: null,
    at: "2025-11-03T10:00:00",
    ...fields,
  }) as Condition;

describe("conditions", () => {
  it("says since when an active condition has been, and when a past one ended", () => {
    expect(conditionLine(condition({}))).toBe("Since Nov 2025");
    expect(conditionLine(condition({ onset: "2024-02-10" }))).toBe("Since Feb 2024");
    expect(
      conditionLine(condition({ active: false, status: "resolved", ended: "2026-08-12" })),
    ).toBe("Ended 12 Aug 2026");
    expect(conditionLine(condition({ active: false, at: "2026-08-12T10:00:00" }))).toBe(
      "12 Aug 2026",
    );
  });

  it("names its status, and a ruled-out one as such", () => {
    expect(conditionStatusLabel(condition({ status: "recurrence" }))).toBe("Came back");
    expect(conditionStatusLabel(condition({ status: "remission", active: false }))).toBe(
      "In remission",
    );
    expect(conditionStatusLabel(condition({ refuted: true, active: false }))).toBe("Ruled out");
  });
});
