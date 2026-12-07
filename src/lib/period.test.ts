import { describe, expect, it } from "vitest";
import { periodDates } from "@/lib/period";

describe("periodDates", () => {
  // Thursday 3 Dec 2026, 23:30 UTC: already Friday the 4th in Lagos.
  const now = new Date("2026-12-03T23:30:00Z");

  it("reads the day in Lagos time", () => {
    expect(periodDates("today", now)).toEqual({ start_date: "2026-12-04", end_date: "2026-12-04" });
  });

  it("starts a week on Monday and a month on the 1st", () => {
    expect(periodDates("week", now)).toEqual({ start_date: "2026-11-30", end_date: "2026-12-04" });
    expect(periodDates("month", now)).toEqual({ start_date: "2026-12-01", end_date: "2026-12-04" });
  });

  it("keeps a Sunday in the week that began the Monday before", () => {
    expect(periodDates("week", new Date("2026-12-06T12:00:00Z")).start_date).toBe("2026-11-30");
  });
});
