import type { LinkProps } from "@tanstack/react-router";
import type { RecordRow, TimelineCategory, TimelineItem } from "@/features/patient/api/records";
import { formatStay } from "@/features/patient/lib/visits";
import { bloodPressureStatus } from "@/features/patient/lib/vitals";
import { formatDay } from "@/lib/format";

// The Timeline (`GET /api/records/timeline/mine`): the records a patient may read, their
// check-ins and their admissions, at every hospital, newest first. Appointments aren't on it.
// A visit's own records page lists the same rows.

export type TimelineKind = "result" | "visit" | "vital" | "medication" | "imaging" | "note";

export type TimelineFilter = "all" | TimelineCategory;

export const timelineFilters: { value: TimelineFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "visits", label: "Visits" },
  { value: "results", label: "Results" },
  { value: "imaging", label: "Imaging" },
  { value: "medication", label: "Medications" },
  { value: "vitals", label: "Vitals" },
  { value: "notes", label: "Notes" },
];

/** One row of the Timeline, or of a visit's records. */
export type TimelineEntry = {
  id: string;
  kind: TimelineKind;
  at: string;
  title: string;
  /** The line under the title: "Impression: no acute findings". */
  detail: string | null;
  /** "25 Sep 2026 · ABC Hospital · Dr. Adaeze Okafor". */
  meta: string;
  facility: string | null;
  /** Arrived in the last two weeks. */
  isNew: boolean;
  /** Where it opens. */
  to: LinkProps["to"];
  params?: LinkProps["params"];
  search?: LinkProps["search"];
};

const FRESH_DAYS = 14;
const DAY = 24 * 60 * 60_000;

const isRecent = (at: string, now: Date) => {
  const age = now.getTime() - new Date(at).getTime();
  return age >= 0 && age < FRESH_DAYS * DAY;
};

const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

const sentence = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** "Within your target (<140/90)" or how far out of it a blood pressure reading is. */
function pressureNote(reading: string | null) {
  const status = bloodPressureStatus(reading);
  if (!status) return null;
  if (status.level === "normal") return "Within your target (<140/90)";
  if (status.level === "low") return "Below your target range";
  return status.severe ? "Above your target (<140/90)" : "Near the top of your target (<140/90)";
}

const nightsText = (nights: number | null, still: boolean) =>
  nights === null
    ? null
    : `${nights} ${nights === 1 ? "night" : "nights"}${still ? " so far" : ""}`;

/**
 * A record as a row; null for a kind the app doesn't know yet. A record with its own read opens
 * it (the same page a notification opens); vital signs and medicines open their lists.
 */
export function recordEntry(row: RecordRow, now = new Date()): TimelineEntry | null {
  const base = {
    id: `record-${row.id}`,
    at: row.at,
    meta: line(formatDay(new Date(row.at)), row.facility?.name, row.by),
    facility: row.facility?.name ?? null,
    isNew: false,
    ...(row.openAs
      ? {
          to: "/patient/notifications/open" as const,
          search: { type: row.openAs.type, id: row.openAs.id, notification: "" },
        }
      : {}),
  };
  switch (row.type) {
    case "vital_signs":
      return {
        ...base,
        kind: "vital",
        title: row.bloodPressure ? `Blood pressure ${row.bloodPressure} mmHg` : "Vital signs",
        detail:
          pressureNote(row.bloodPressure) ??
          (row.heartRate != null ? `Pulse ${row.heartRate} bpm` : null),
        to: "/patient/health/vitals",
      };
    case "drug_record":
      return {
        ...base,
        kind: "medication",
        title: row.drug ? `${row.drug} prescribed` : "Medicine prescribed",
        detail: null,
        isNew: isRecent(row.at, now),
        to: "/patient/health/medications",
      };
    case "soap_note":
      return {
        ...base,
        kind: "note",
        title: row.complaint ?? "Consultation note",
        detail: row.diagnosis,
        to: base.to ?? "/patient/health/timeline",
      };
    case "doctor_discharge_form":
      return {
        ...base,
        kind: "note",
        title: "Discharge summary",
        detail: row.diagnosis,
        to: base.to ?? "/patient/health/timeline",
      };
    case "lab_test_result":
      return {
        ...base,
        kind: "result",
        // TODO(api): the record doesn't name the test; its read does.
        title: "Lab result",
        detail: row.value ?? row.interpretation ?? "Result ready · tap to view",
        isNew: isRecent(row.at, now),
        to: base.to ?? "/patient/health/results",
      };
    case "scan_result":
      return {
        ...base,
        kind: "imaging",
        // TODO(api): the record doesn't name the scan; its read does.
        title: "Scan report",
        detail: row.impression
          ? `Impression: ${sentence(row.impression)}`
          : "Report ready · tap to view",
        isNew: isRecent(row.at, now),
        to: base.to ?? "/patient/health/scans",
      };
    default:
      return null;
  }
}

/** A check-in or admission as a row, opening the records from it. */
function visitEntry(item: TimelineItem): TimelineEntry | null {
  if (item.checkIn) {
    const checkIn = item.checkIn;
    return {
      id: `check-in-${checkIn.id}`,
      kind: "visit",
      at: checkIn.at,
      title: checkIn.open ? "At the facility now" : "Visit",
      detail: checkIn.open ? "Checked in" : null,
      meta: line(formatDay(new Date(checkIn.at)), checkIn.facility?.name),
      facility: checkIn.facility?.name ?? null,
      isNew: false,
      to: "/patient/health/visits/check-ins/$checkInId",
      params: { checkInId: checkIn.id },
    };
  }
  if (item.admission) {
    const stay = item.admission;
    const still = !stay.dischargedAt;
    return {
      id: `admission-${stay.id}`,
      kind: "visit",
      at: stay.at,
      title: still ? "Admitted now" : "Admission",
      detail: nightsText(stay.nights, still),
      meta: line(
        still
          ? `Since ${formatDay(new Date(stay.at))}`
          : formatStay(new Date(stay.at), new Date(stay.dischargedAt!)),
        stay.facility?.name,
      ),
      facility: stay.facility?.name ?? null,
      isNew: false,
      to: "/patient/health/visits/stays/$admissionId",
      params: { admissionId: stay.id },
    };
  }
  return null;
}

/** The timeline's items as rows, in the API's order (newest first). */
export function timelineEntries(items: TimelineItem[], now = new Date()): TimelineEntry[] {
  return items.flatMap((item) => {
    const entry = item.record ? recordEntry(item.record, now) : visitEntry(item);
    return entry ? [entry] : [];
  });
}

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

/** Entries in runs of the same month ("October 2026"), keeping their order. */
export function groupByMonth(entries: TimelineEntry[]) {
  const groups: { label: string; entries: TimelineEntry[] }[] = [];
  for (const entry of entries) {
    const label = monthYear.format(new Date(entry.at));
    const last = groups.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }
  return groups;
}
