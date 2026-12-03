import { describe, expect, it } from "vitest";
import { compareTimes } from "@/lib/compare-times";

describe("compareTimes", () => {
  it("orders Lagos and UTC times by the moment they mean, not as text", () => {
    // 08:45 UTC is 09:45 in Lagos: after 09:30 Lagos, though "08" sorts before "09" as text.
    const times = ["2026-12-03T08:45:00Z", "2026-12-03T09:30:00+01:00"];
    expect(times.toSorted(compareTimes)).toEqual([
      "2026-12-03T09:30:00+01:00",
      "2026-12-03T08:45:00Z",
    ]);
  });

  it("treats the same moment in either form as equal", () => {
    expect(compareTimes("2026-12-03T08:30:00Z", "2026-12-03T09:30:00+01:00")).toBe(0);
  });

  it("orders dates, and puts a missing time first", () => {
    expect(["2026-12-03", null, "2026-12-01"].toSorted(compareTimes)).toEqual([
      null,
      "2026-12-01",
      "2026-12-03",
    ]);
  });
});
