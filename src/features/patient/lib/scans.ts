import type { ScanReport } from "@/features/patient/api/pending";
import type { ResultStep, ScanItem } from "@/features/patient/api/results";
import { formatDateCommaTime, formatDayMonth, formatTime, plural } from "@/lib/format";
import { compareTimes } from "@/lib/compare-times";
import type { PrivateFile } from "@/lib/private-files";

// Working out the scan pages' views from the patient's scans (`api/results.ts`) and, where there
// is one, the pending report record. TODO(api): the body part and the scan's type aren't
// served to patients yet (api/pending.ts), so without the record only the scan, its steps and its
// approved report are known.

/** A scan with its report (if any) and what the pages show for it. */
export type ScanView = {
  /** The scan's sqid. */
  id: string;
  name: string;
  /** When it was ordered. */
  at: string;
  /** The radiology unit that did it. */
  facility: string | null;
  /** TODO(api): the scans list doesn't say who ordered it. */
  orderedBy: string | null;
  steps: ResultStep[];
  /** How far along it is: `ordered`, `received`, `image_collected` or `result_ready`. */
  step: string;
  /** The unit refused it: its reason, or "" without one. Null for a scan that's going ahead. */
  notDone: string | null;
  report: ScanReport | null;
  recommendation: string | null;
  /** The approved report's pictures, and any other files with it. Their links expire. */
  images: PrivateFile[];
  otherFiles: PrivateFile[];
  /** When the images were taken, else when it was ordered. */
  scannedAt: string;
  /** The report is out (`ready`), or it's still being worked on (`progress`). */
  state: "ready" | "progress";
  /** The report came out within the last two weeks. */
  isNew: boolean;
};

const SCAN_STEPS = ["ordered", "received", "image_collected", "result_ready"] as const;

const NEW_FOR_DAYS = 14;
const DAY = 24 * 60 * 60_000;

/** When `step` happened, if it has a time. */
export const stepAt = (steps: ResultStep[], step: string) =>
  steps.find((entry) => entry.step === step)?.at ?? null;

/** Every scan with its report and state, newest first. */
export function scanViews(items: ScanItem[], reports: ScanReport[], now = new Date()): ScanView[] {
  return items
    .map((item) => {
      const pending = reports.find((candidate) => candidate.scanId === item.id) ?? null;
      const notDone = item.step === "not_done" ? (item.rejection ?? "") : null;
      // A report is only sent once approved, whatever the step says.
      const ready = notDone == null && (!!item.report || item.step === "result_ready");
      const capturedAt = stepAt(item.steps, "image_collected");
      const reportedAt = item.report?.reportedAt ?? stepAt(item.steps, "result_ready");
      const scannedAt = capturedAt ?? item.orderedAt;
      const report: ScanReport | null = item.report
        ? {
            scanId: item.id,
            stage: "ready",
            scannedAt,
            capturedAt,
            bodyPart: pending?.bodyPart ?? null,
            type: pending?.type ?? null,
            reportedBy: item.report.reportedBy ?? pending?.reportedBy ?? null,
            reportedAt,
            impression: item.report.impression,
            findings: item.report.findings,
          }
        : pending && { ...pending, stage: pending.stage === "ready" ? "reviewing" : pending.stage };
      const reported = ready && reportedAt ? new Date(reportedAt).getTime() : null;
      return {
        id: item.id,
        name: item.name,
        at: item.orderedAt,
        facility: item.unit?.name ?? null,
        orderedBy: null,
        steps: item.steps,
        step: ready ? "result_ready" : item.step,
        notDone,
        report,
        recommendation: item.report?.recommendation ?? null,
        images: item.report?.files.filter((file) => file.kind === "images") ?? [],
        otherFiles: item.report?.files.filter((file) => file.kind !== "images") ?? [],
        scannedAt,
        state: ready ? ("ready" as const) : ("progress" as const),
        isNew:
          reported != null &&
          now.getTime() - reported < NEW_FOR_DAYS * DAY &&
          reported <= now.getTime(),
      };
    })
    .sort((a, b) => compareTimes(b.scannedAt, a.scannedAt));
}

/** The tag a scan wears: not done, awaiting its report, newly reported, or final. */
export function scanTag(scan: ScanView) {
  if (scan.notDone != null) return { tone: "error" as const, label: "Not done" };
  if (scan.state === "progress") return { tone: "warning" as const, label: "Awaiting report" };
  if (scan.isNew) return { tone: "info" as const, label: "New" };
  return { tone: "brand" as const, label: "Final" };
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** A day as the list's dividers print it: "Today", "Yesterday" or "25 Sep, 2026". */
export function dayLabel(date: Date, now = new Date()) {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, now)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";
  return `${formatDayMonth(date)}, ${date.getFullYear()}`;
}

/** Scans in runs of the same day, each under its day's label, keeping their order. */
export function groupByDay(scans: ScanView[], now = new Date()) {
  const groups: { label: string; scans: ScanView[] }[] = [];
  for (const scan of scans) {
    const label = dayLabel(new Date(scan.scannedAt), now);
    const last = groups.at(-1);
    if (last?.label === label) last.scans.push(scan);
    else groups.push({ label, scans: [scan] });
  }
  return groups;
}

/** A list row's line: where, then the time (today), the images or other files, or "Report only". */
export function scanRowDetail(scan: ScanView, now = new Date()) {
  const at = new Date(scan.scannedAt);
  const extra = sameDay(at, now)
    ? formatTime(at)
    : scan.state === "ready" && scan.report
      ? scan.images.length
        ? plural(scan.images.length, "image")
        : scan.otherFiles.length
          ? plural(scan.otherFiles.length, "file")
          : "Report only"
      : null;
  return [scan.facility, extra].filter(Boolean).join(" · ");
}

/** When something happened, as the details print it: "Today, 9:20 AM" or "25 Sep 2026, 9:20 AM". */
export function scanTime(at: string, now = new Date()) {
  const date = new Date(at);
  return sameDay(date, now) ? `Today, ${formatTime(date)}` : formatDateCommaTime(date);
}

export type ProgressStep = {
  label: string;
  state: "done" | "current" | "pending";
  /** The time it happened, or what to expect. */
  detail: string;
};

const scanSteps: Record<(typeof SCAN_STEPS)[number], { label: string; hint: string }> = {
  ordered: { label: "Scan ordered", hint: "" },
  received: { label: "Received by radiology", hint: "Waiting for your scan" },
  image_collected: { label: "Images captured", hint: "In progress" },
  result_ready: { label: "Report ready", hint: "Usually 2–3 working days" },
};

/**
 * Steps from `order` with their state: done up to the current step (or a later one that has a
 * time: a step can be passed without one), then the next one in progress. A refused test has no
 * step in progress.
 */
export function stepStates<T extends string>(
  order: readonly T[],
  steps: ResultStep[],
  current: string,
  info: Record<T, { label: string; hint: string }>,
  now = new Date(),
): ProgressStep[] {
  const timed = order.reduce((last, step, index) => (stepAt(steps, step) ? index : last), -1);
  const reached = Math.max(order.indexOf(current as T), timed);
  const stopped = current === "not_done";
  return order.map((step, index) => {
    const at = stepAt(steps, step);
    const state =
      index <= reached ? "done" : index === reached + 1 && !stopped ? "current" : "pending";
    return {
      label: info[step].label,
      state,
      detail: state === "done" ? (at ? scanTime(at, now) : "") : info[step].hint,
    };
  });
}

/** A scan's way to its report: ordered, received, images captured, report ready. */
export function progressSteps(scan: ScanView, now = new Date()): ProgressStep[] {
  return stepStates(
    SCAN_STEPS,
    scan.steps,
    scan.notDone != null ? "not_done" : scan.step,
    scanSteps,
    now,
  );
}
