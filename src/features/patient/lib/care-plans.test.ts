import { describe, expect, it } from "vitest";
import type { CarePlan, CarePlanGoal } from "@/features/patient/api/health-records";
import { goalLine, goalStatus, planLine, splitPlans } from "@/features/patient/lib/care-plans";

const plan = (overrides: Partial<CarePlan>) =>
  ({
    id: "plan",
    name: "Hypertension plan",
    status: "active",
    facility: "ABC Hospital",
    startedAt: "2026-10-15T10:00:00Z",
    endedAt: null,
    problems: [],
    ...overrides,
  }) as CarePlan;

describe("care plans", () => {
  it("splits running plans (active or on hold) from ended ones", () => {
    const { active, ended } = splitPlans([
      plan({ id: "a" }),
      plan({ id: "b", status: "completed" }),
      plan({ id: "c", status: "revoked" }),
      plan({ id: "d", status: "on_hold" }),
    ]);
    expect(active.map((p) => p.id)).toEqual(["a", "d"]);
    expect(ended.map((p) => p.id)).toEqual(["b", "c"]);
  });

  it("says when a plan started, or when it ended", () => {
    expect(planLine(plan({}))).toBe("ABC Hospital · Started 15 Oct 2026");
    expect(
      planLine(plan({ status: "completed", facility: "LUTH", endedAt: "2026-08-30T10:00:00Z" })),
    ).toBe("LUTH · Ended 30 Aug 2026");
  });

  it("words a goal and how it's going", () => {
    const goal: CarePlanGoal = {
      id: "g",
      description: "Lower blood pressure",
      target: "Under 130/80 mmHg",
      timeframe: "3 months",
      status: "partially_met",
      lastCheckedAt: "2026-12-01T10:00:00Z",
    };
    expect(goalLine(goal)).toBe("Under 130/80 mmHg · within 3 months · Checked 01 Dec 2026");
    expect(goalLine({ ...goal, target: null, timeframe: null, lastCheckedAt: null })).toBeNull();
    expect(goalStatus(goal)).toEqual({ label: "Partly met", tone: "warning" });
    expect(goalStatus({ ...goal, status: "withdrawn" }).label).toBe("Withdrawn");
  });
});
