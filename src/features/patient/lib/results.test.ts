import { describe, expect, it } from "vitest";
import type { LabReport } from "@/features/patient/api/pending-results";
import type { LabItem } from "@/features/patient/api/results";
import {
  groupTestsByDay,
  labProgressSteps,
  labTestsOf,
  listTag,
  rangeLabel,
  rangePosition,
  rangeVerdict,
  type ResultValue,
  shortDoctor,
  slug,
  testHeaderLine,
  testRowDetail,
  valueRowDetail,
  valueTrend,
} from "@/features/patient/lib/results";

const now = new Date("2026-11-25T15:00:00");

/** A lab test as `api/results.ts` reads it. */
const item = (
  id: string,
  name: string,
  times: { ordered?: string; received?: string; collected?: string; resulted?: string },
  fields: Partial<LabItem> = {},
): LabItem => ({
  id,
  name,
  laboratory: { id: "lab-abc", name: "ABC Hospital Laboratory" },
  orderedAt: times.ordered ?? "2026-11-01T09:00:00",
  orderedBy: "Dr. Adaeze Okafor",
  visit: { hospital: "ABC Hospital", at: "2026-11-01T09:00:00" },
  step: times.resulted ? "result_ready" : times.collected ? "sample_collected" : "ordered",
  steps: [
    { step: "ordered", at: times.ordered ?? "2026-11-01T09:00:00" },
    { step: "received_by_lab", at: times.received ?? null },
    { step: "sample_collected", at: times.collected ?? null },
    { step: "result_ready", at: times.resulted ?? null },
  ],
  rejection: null,
  result: times.resulted
    ? { values: [], interpretation: null, correlation: null, comments: null }
    : null,
  ...fields,
});

const extras = (itemId: string, fields: Partial<LabReport> = {}): LabReport => ({
  item: itemId,
  specimen: "Blood",
  method: null,
  about: null,
  values: [],
  qualitative: null,
  amendment: null,
  ...fields,
});

const haemoglobin: ResultValue = {
  id: "haemoglobin",
  name: "Haemoglobin",
  value: "12.8",
  unit: "g/dL",
  flag: "low",
  low: "13.0",
  high: "17.0",
  about: null,
  history: [
    { at: "2025-03-10T10:00:00", value: 10.2 },
    { at: "2025-11-10T10:00:00", value: 11.4 },
  ],
};
const { id: _id, ...haemoglobinExtras } = haemoglobin;

const value = (name: string, reading: string, low: number | null, high: number | null) => ({
  name,
  value: reading,
  unit: "µmol/L",
  low,
  high,
  rangeText: null,
});

describe("labTestsOf", () => {
  const items = [
    item(
      "fbc",
      "Full Blood Count",
      { collected: "2026-11-20T08:12:00", resulted: "2026-11-20T14:40:00" },
      {
        result: {
          values: [value("Haemoglobin", "12.8", 13, 17), value("MCV", "88", 80, 100)],
          interpretation: "Mild anaemia.",
          correlation: null,
          comments: "Repeat in 3 months.",
        },
      },
    ),
    item("lipids", "Lipid Profile", { collected: "2026-11-25T08:40:00" }),
    item(
      "creatinine",
      "Creatinine",
      { collected: "2026-11-13T09:00:00", resulted: "2026-11-13T15:00:00" },
      {
        result: {
          values: [value("Creatinine", "130", 62, 106)],
          interpretation: null,
          correlation: null,
          comments: null,
        },
      },
    ),
    // Accepted, though the list still says "sample collected" (staging does this).
    item(
      "hba1c",
      "HbA1c",
      { collected: "2026-11-13T09:00:00" },
      {
        step: "sample_collected",
        result: {
          values: [value("HbA1c", "5.6", 4, 5.6)],
          interpretation: null,
          correlation: null,
          comments: null,
        },
      },
    ),
    item("urine", "Urinalysis", {
      collected: "2026-11-13T08:00:00",
      resulted: "2026-11-13T12:00:00",
    }),
    item(
      "vitd",
      "Vitamin D",
      { received: "2026-11-12T10:00:00" },
      {
        step: "not_done",
        rejection: "Sample damaged.",
      },
    ),
  ];
  const tests = labTestsOf(
    items,
    [
      extras("fbc", {
        values: [haemoglobinExtras, { ...haemoglobinExtras, name: "MCV", flag: "normal" }],
      }),
      extras("urine", {
        amendment: {
          at: "2026-11-15T10:00:00",
          summary: "Updated",
          changes: [],
          reason: null,
          by: null,
        },
      }),
    ],
    now,
  );

  it("builds each test from the list and the lab's extras, newest first", () => {
    expect(tests.map((test) => test.id)).toEqual([
      "lipids",
      "fbc",
      "creatinine",
      "hba1c",
      "urine",
      "vitd",
    ]);
    const fbc = tests[1];
    expect(fbc).toMatchObject({
      layout: "panel",
      facility: "ABC Hospital",
      laboratory: "ABC Hospital Laboratory",
      orderedBy: "Dr. Adaeze Okafor",
      visit: "ABC Hospital · 1 Nov 2026",
      note: "Mild anaemia. Repeat in 3 months.",
      isNew: true,
    });
    expect(fbc?.values[0]).toEqual(haemoglobin);
  });

  it("flags the list's values against their ranges, and picks the layout", () => {
    expect(tests.map((test) => test.layout)).toEqual([
      "processing",
      "panel",
      "panel",
      "panel",
      "amended",
      "processing",
    ]);
    expect(tests[2]?.values[0]).toMatchObject({
      id: "creatinine",
      low: "62",
      high: "106",
      flag: "high",
    });
    expect(tests[2]?.isNew).toBe(false);
    expect(tests[3]?.step).toBe("result_ready");
    expect(tests[5]?.notDone).toBe("Sample damaged.");
  });

  it("tags and describes each row", () => {
    expect(tests.map((test) => listTag(test).label)).toEqual([
      "Processing",
      "New",
      "High",
      "Normal",
      "Amended",
      "Not done",
    ]);
    expect(tests.map((test) => testRowDetail(test, now))).toEqual([
      "ABC Hospital · Collected 8:40 AM",
      "2 tests · ABC Hospital · Dr. Okafor",
      "130 µmol/L · ABC Hospital",
      "5.6 µmol/L · ABC Hospital",
      "ABC Hospital · Amended 15 Nov",
      "ABC Hospital · Ordered 1 Nov",
    ]);
  });

  it("groups by day and heads a test", () => {
    expect(groupTestsByDay(tests, now).map((group) => group.label)).toEqual([
      "Today",
      "20 Nov, 2026",
      "13 Nov, 2026",
      "1 Nov, 2026",
    ]);
    expect(testHeaderLine(tests[0]!, now)).toBe("Today · ABC Hospital Laboratory");
    expect(testHeaderLine(tests[1]!, now)).toBe("20 Nov 2026 · ABC Hospital Laboratory · 2 tests");
  });

  it("steps a test through the lab, counting a step passed without a time as done", () => {
    expect(labProgressSteps(tests[0]!, now).map((step) => [step.state, step.detail])).toEqual([
      ["done", "1 Nov 2026, 9:00 AM"],
      ["done", ""],
      ["done", "Today, 8:40 AM"],
      ["current", "Usually ready within 24 hours"],
    ]);
  });

  it("stops a refused test where it got to, with nothing in progress", () => {
    expect(labProgressSteps(tests[5]!, now).map((step) => step.state)).toEqual([
      "done",
      "done",
      "pending",
      "pending",
    ]);
  });
});

describe("values", () => {
  it("prints ranges and rows", () => {
    expect(rangeLabel(haemoglobin)).toBe("13.0–17.0");
    expect(rangeLabel(haemoglobin, " ")).toBe("13.0 – 17.0");
    expect(rangeLabel({ low: null, high: "5.7" })).toBe("< 5.7");
    expect(rangeLabel({ low: null, high: null })).toBeNull();
    expect(valueRowDetail(haemoglobin)).toBe("12.8 g/dL · Normal 13.0–17.0");
  });

  it("says where a value sits", () => {
    expect(rangeVerdict(haemoglobin)).toBe("Slightly below normal");
    expect(rangeVerdict({ ...haemoglobin, value: "9" })).toBe("Below normal");
    expect(rangeVerdict({ ...haemoglobin, value: "15" })).toBe("Within normal range");
    expect(rangeVerdict({ ...haemoglobin, value: "17.5" })).toBe("Slightly above normal");
    expect(rangeVerdict({ ...haemoglobin, value: "Negative" })).toBeNull();
    // Three zones each as wide as the range: 9–13, 13–17, 17–21.
    expect(rangePosition(haemoglobin)).toBeCloseTo(31.67, 1);
    expect(rangePosition({ ...haemoglobin, value: "30" })).toBe(98);
    expect(rangePosition({ ...haemoglobin, low: null })).toBeNull();
  });

  it("charts a value's readings over the chosen period", () => {
    const test = labTestsOf(
      [
        item("fbc", "Full Blood Count", {
          collected: "2026-09-25T08:00:00",
          resulted: "2026-09-25T14:40:00",
        }),
      ],
      [],
      now,
    )[0]!;
    expect(valueTrend(haemoglobin, test, "all", now).map((bucket) => bucket.label)).toEqual([
      "Mar 2025",
      "Nov 2025",
      "Sep 2026",
    ]);
    expect(valueTrend(haemoglobin, test, "1y", now).map((bucket) => bucket.values)).toEqual([
      [12.8],
    ]);
    expect(valueTrend(haemoglobin, test, "3y", now)).toHaveLength(3);
  });

  it("shortens names", () => {
    expect(shortDoctor("Dr. Adaeze Okafor")).toBe("Dr. Okafor");
    expect(shortDoctor("Grace Udo")).toBe("Grace Udo");
    expect(slug("Malaria parasite (RDT)")).toBe("malaria-parasite-rdt");
  });
});
