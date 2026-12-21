import type { LabReport } from "@/features/patient/api/pending-results";
import type { LabItem, ResultStep } from "@/features/patient/api/results";
import { dayLabel, type ProgressStep, stepAt, stepStates } from "@/features/patient/lib/scans";
import type { TrendBucket } from "@/features/patient/lib/vitals";
import { formatDay, formatDayMonth, formatTime, plural } from "@/lib/format";
import { compareTimes } from "@/lib/compare-times";

// Working out the Test results pages from the patient's lab tests (`api/results.ts`) and, where
// there is one, the lab's extras (`api/pending-results.ts`). TODO(api): specimens, what a value
// means, earlier readings, amendments and word results aren't served to patients yet, so without
// the extras only the test, its steps and its accepted values are known.

type Flag = "normal" | "low" | "high";

/** One value of a test, e.g. Haemoglobin 12.8 g/dL. */
export type ResultValue = {
  id: string;
  name: string;
  value: string;
  unit: string;
  flag: Flag;
  low: string | null;
  high: string | null;
  about: string | null;
  history: { at: string; value: number }[];
};

/** A lab test with what the pages show for it. */
export type LabTest = {
  /** The test's sqid. */
  id: string;
  name: string;
  /** When the sample was taken, else when it was ordered. */
  at: string;
  /** When the sample was taken, if known. */
  collectedAt: string | null;
  /** Where the patient was seen: the visit's hospital, else the lab. */
  facility: string | null;
  /** The laboratory that did it. */
  laboratory: string | null;
  orderedBy: string | null;
  /** The visit it was ordered at, e.g. "ABC Hospital · 12 Dec 2026". */
  visit: string | null;
  steps: ResultStep[];
  /** How far along it is: `ordered`, `received_by_lab`, `sample_collected` or `result_ready`. */
  step: string;
  /** The lab refused it: its reason, or "" without one. Null for a test that's going ahead. */
  notDone: string | null;
  resultedAt: string | null;
  /** The lab's interpretation and comments, once accepted. */
  note: string | null;
  report: LabReport | null;
  values: ResultValue[];
  /** Which details page it gets: still processing, amended, a word result, or a list of values. */
  layout: "processing" | "amended" | "qualitative" | "panel";
  /** Its results came out within the last week. */
  isNew: boolean;
};

const LAB_STEPS = ["ordered", "received_by_lab", "sample_collected", "result_ready"] as const;

const NEW_FOR_DAYS = 7;
const DAY = 24 * 60 * 60_000;

/** A name as a URL segment: "Full Blood Count" → "full-blood-count". */
export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Low or high against the range; a word, or a value without a range, is normal. */
function flagOf(value: string, low: number | null, high: number | null): Flag {
  const reading = Number(value);
  if (!value.trim() || Number.isNaN(reading)) return "normal";
  if (low != null && reading < low) return "low";
  if (high != null && reading > high) return "high";
  return "normal";
}

/** "13", "13.5": a range end as text. */
const rangeEnd = (end: number | null) => (end == null ? null : String(end));

/** The patient's lab tests with the lab's extras where there are any, newest first. */
export function labTestsOf(items: LabItem[], reports: LabReport[], now = new Date()): LabTest[] {
  return items
    .map((item) => {
      const report = reports.find((entry) => entry.item === item.id) ?? null;
      const values: ResultValue[] = report?.values.length
        ? report.values.map((value) => ({ ...value, id: slug(value.name) }))
        : (item.result?.values ?? []).map((value) => ({
            id: slug(value.name),
            name: value.name,
            value: value.value,
            unit: value.unit,
            flag: flagOf(value.value, value.low, value.high),
            low: rangeEnd(value.low),
            high: rangeEnd(value.high),
            about: value.rangeText,
            history: [],
          }));
      const notDone = item.step === "not_done" ? (item.rejection ?? "") : null;
      // A result is only sent once a doctor accepts it, whatever the step says.
      const ready = notDone == null && (!!item.result || item.step === "result_ready");
      const collectedAt = stepAt(item.steps, "sample_collected");
      const resultedAt = stepAt(item.steps, "result_ready");
      const resulted = resultedAt ? new Date(resultedAt).getTime() : null;
      return {
        id: item.id,
        name: item.name,
        at: collectedAt ?? item.orderedAt,
        collectedAt,
        facility: item.visit?.hospital ?? item.laboratory?.name ?? null,
        laboratory: item.laboratory?.name ?? null,
        orderedBy: item.orderedBy,
        visit: item.visit
          ? [item.visit.hospital, formatDay(new Date(item.visit.at))].filter(Boolean).join(" · ")
          : null,
        steps: item.steps,
        step: ready ? "result_ready" : item.step,
        notDone,
        resultedAt,
        note:
          [item.result?.interpretation, item.result?.correlation, item.result?.comments]
            .filter(Boolean)
            .join(" ") || null,
        report,
        values,
        layout: !ready
          ? ("processing" as const)
          : report?.amendment
            ? ("amended" as const)
            : report?.qualitative
              ? ("qualitative" as const)
              : ("panel" as const),
        isNew:
          ready &&
          resulted != null &&
          resulted <= now.getTime() &&
          now.getTime() - resulted < NEW_FOR_DAYS * DAY,
      };
    })
    .sort((a, b) => compareTimes(b.at, a.at));
}

type Tone = "success" | "warning" | "info" | "neutral" | "brand" | "error";

const flagTags: Record<Flag, { tone: Tone; label: string }> = {
  normal: { tone: "success", label: "Normal" },
  low: { tone: "warning", label: "Low" },
  high: { tone: "error", label: "High" },
};

/** A value's tag: Normal, Low or High. */
export const flagTag = (flag: Flag) => flagTags[flag];

/** The tag a test wears on its details page: Not done, Processing, Amended or Final. */
export function statusTag(test: LabTest): { tone: Tone; label: string } {
  if (test.notDone != null) return { tone: "error", label: "Not done" };
  if (test.layout === "processing") return { tone: "neutral", label: "Processing" };
  if (test.layout === "amended") return { tone: "brand", label: "Amended" };
  return { tone: "brand", label: "Final" };
}

/** A test with a single value, which the list opens straight to. */
export const singleValue = (test: LabTest) =>
  test.layout === "panel" && test.values.length === 1 ? test.values[0] : null;

/** The tag a test wears in the list: its status, its one value's flag, or New. */
export function listTag(test: LabTest) {
  const single = singleValue(test);
  if (test.layout === "processing" || test.layout === "amended") return statusTag(test);
  if (single) return flagTag(single.flag);
  if (test.isNew) return { tone: "info" as const, label: "New" };
  return statusTag(test);
}

/** "Dr. Adaeze Okafor" → "Dr. Okafor"; other names as they are. */
export function shortDoctor(name: string | null) {
  if (!name?.startsWith("Dr. ")) return name;
  return `Dr. ${name.split(" ").at(-1)}`;
}

/** "12.8 g/dL". */
export const valueWithUnit = (value: ResultValue) =>
  [value.value, value.unit].filter(Boolean).join(" ");

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** A list row's line: what came back, where, and who asked for it or when it changed. */
export function testRowDetail(test: LabTest, now = new Date()) {
  const single = singleValue(test);
  const at = new Date(test.at);
  const when = sameDay(at, now) ? formatTime(at) : formatDayMonth(at);
  const parts =
    test.notDone != null
      ? [test.facility, `Ordered ${when}`]
      : test.layout === "processing"
        ? [test.facility, `${test.collectedAt ? "Collected" : "Ordered"} ${when}`]
        : test.layout === "amended" && test.report?.amendment
          ? [test.facility, `Amended ${formatDayMonth(new Date(test.report.amendment.at))}`]
          : test.layout === "qualitative" && test.report?.qualitative
            ? [test.report.qualitative.result, test.facility]
            : single
              ? [valueWithUnit(single), test.facility]
              : test.values.length
                ? [plural(test.values.length, "test"), test.facility, shortDoctor(test.orderedBy)]
                : [test.facility, "Results ready"];
  return parts.filter(Boolean).join(" · ");
}

/** A value's normal range: "13.0–17.0", "< 5.7", "> 60", or null without one. */
export function rangeLabel(value: Pick<ResultValue, "low" | "high">, gap = "") {
  if (value.low && value.high) return `${value.low}${gap}–${gap}${value.high}`;
  if (value.high) return `< ${value.high}`;
  if (value.low) return `> ${value.low}`;
  return null;
}

/** A panel row's line: "12.8 g/dL · Normal 13.0–17.0". */
export function valueRowDetail(value: ResultValue) {
  const range = rangeLabel(value);
  return [valueWithUnit(value), range && `Normal ${range}`].filter(Boolean).join(" · ");
}

/** Tests in runs of the same day, each under its day's label, keeping their order. */
export function groupTestsByDay(tests: LabTest[], now = new Date()) {
  const groups: { label: string; tests: LabTest[] }[] = [];
  for (const test of tests) {
    const label = dayLabel(new Date(test.at), now);
    const last = groups.at(-1);
    if (last?.label === label) last.tests.push(test);
    else groups.push({ label, tests: [test] });
  }
  return groups;
}

/** The line under a test's name: "Today · ABC Hospital Laboratory · 6 tests". */
export function testHeaderLine(test: LabTest, now = new Date()) {
  const at = new Date(test.at);
  return [
    sameDay(at, now) ? "Today" : formatDay(at),
    test.laboratory,
    test.layout === "panel" && test.values.length > 1 ? plural(test.values.length, "test") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Blood · 25 Sep, 8:12 AM": the specimen and when it was taken. */
export function specimenLine(test: LabTest) {
  const at = test.collectedAt ? new Date(test.collectedAt) : null;
  return (
    [test.report?.specimen, at && `${formatDayMonth(at)}, ${formatTime(at)}`]
      .filter(Boolean)
      .join(" · ") || null
  );
}

const labSteps: Record<(typeof LAB_STEPS)[number], { label: string; hint: string }> = {
  ordered: { label: "Test ordered", hint: "" },
  received_by_lab: { label: "Received by the lab", hint: "On its way to the lab" },
  sample_collected: { label: "Sample collected", hint: "Waiting for your sample" },
  result_ready: { label: "Results ready", hint: "Usually ready within 24 hours" },
};

/** A test's way to its results: ordered, received by the lab, sample collected, results ready. */
export function labProgressSteps(test: LabTest, now = new Date()): ProgressStep[] {
  return stepStates(
    LAB_STEPS,
    test.steps,
    test.notDone != null ? "not_done" : test.step,
    labSteps,
    now,
  );
}

/** Where a value sits against its range, in words: "Slightly below normal", "Within normal range". */
export function rangeVerdict(value: ResultValue) {
  const reading = Number(value.value);
  const low = value.low == null ? null : Number(value.low);
  const high = value.high == null ? null : Number(value.high);
  if (Number.isNaN(reading) || (low == null && high == null)) return null;
  // Within a quarter of the range (a tenth of a one-sided limit) outside it is "slightly".
  const slack = low != null && high != null ? (high - low) * 0.25 : (low ?? high ?? 0) * 0.1;
  if (low != null && reading < low)
    return reading >= low - slack ? "Slightly below normal" : "Below normal";
  if (high != null && reading > high)
    return reading <= high + slack ? "Slightly above normal" : "Above normal";
  return "Within normal range";
}

/**
 * Where the marker sits on the range bar, 0–100: the bar is three equal zones (low, normal,
 * high), each as wide as the normal range.
 */
export function rangePosition(value: ResultValue) {
  const reading = Number(value.value);
  const low = Number(value.low);
  const high = Number(value.high);
  if ([reading, low, high].some(Number.isNaN) || value.low == null || value.high == null)
    return null;
  const span = high - low || 1;
  const position = ((reading - (low - span)) / (span * 3)) * 100;
  return Math.min(98, Math.max(2, position));
}

/** How far back a value's trend looks. */
export type ResultPeriod = "all" | "1y" | "3y";

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

/** A value's readings for the trend chart, oldest first: the earlier ones and this one. */
export function valueTrend(
  value: ResultValue,
  test: LabTest,
  period: ResultPeriod,
  now = new Date(),
): TrendBucket[] {
  const from = new Date(now);
  if (period === "1y") from.setFullYear(now.getFullYear() - 1);
  if (period === "3y") from.setFullYear(now.getFullYear() - 3);
  const current = Number(value.value);
  const readings = [
    ...value.history,
    ...(Number.isNaN(current) ? [] : [{ at: test.resultedAt ?? test.at, value: current }]),
  ];
  return readings
    .filter((reading) => period === "all" || new Date(reading.at) >= from)
    .sort((a, b) => compareTimes(a.at, b.at))
    .map((reading) => {
      const at = new Date(reading.at);
      return {
        key: reading.at,
        // en-GB writes September "Sept" in newer browsers; the designs write "Sep".
        label: monthYear.format(at).replace(/\bSept\b/, "Sep"),
        longLabel: formatDay(at),
        values: [reading.value],
      };
    });
}

/** A value's normal range as the chart's band, when it has both ends. */
export function rangeBand(value: ResultValue) {
  const low = Number(value.low);
  const high = Number(value.high);
  if (value.low == null || value.high == null || Number.isNaN(low) || Number.isNaN(high))
    return null;
  return { low, high };
}
