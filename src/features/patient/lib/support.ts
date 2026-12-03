import type { ReportKind, SupportReport } from "@/features/patient/api/pending-support";
import type { VisitSummary } from "@/features/patient/api/schemas";
import type { ProgressStep } from "@/features/patient/lib/scans";
import { formatDateCommaTime, formatDay, formatDayMonth, formatTime } from "@/lib/format";
import { compareTimes } from "@/lib/compare-times";

/** What a message to support can be about. */
export const supportTopics = [
  "Account & sign-in",
  "Health record",
  "Appointments",
  "Messages",
  "Bills & payments",
  "Sharing",
  "Other",
] as const;

/** Where in the app something went wrong. */
export const appIssuePlaces = [
  "Sign in",
  "Health record",
  "Appointments",
  "Messages",
  "Bills & payments",
  "Sharing",
  "Other",
] as const;

/** What can be wrong with a record. */
export const recordProblems = [
  "It’s not mine",
  "Wrong result or value",
  "Wrong date",
  "Wrong doctor or facility",
  "Other",
] as const;

/** What the patient can ask us to do about access they didn't expect. */
export const accessRequests = [
  "Check it and tell me what you find",
  "Stop their access to my record",
  "Report it to their facility",
  "Something else",
] as const;

/** The longest message, as the design's counter shows. */
export const MESSAGE_MAX = 150;

/** How each kind of report reads in its dialog and once sent. */
export const reportCopy: Record<
  ReportKind,
  { title: string; description: string; placeholder: string; sent: string; sentDetail: string }
> = {
  message: {
    title: "Send a message",
    description: "We usually reply in about 4 hours.",
    placeholder: "Give details to what’s happened…",
    sent: "Message sent!",
    sentDetail:
      "Our support team usually replies in about 4 hours during support hours. We’ll notify you when they do.",
  },
  problem: {
    title: "App issue",
    description: "Tell us where it happened and what went wrong.",
    placeholder: "Give details to what’s happened…",
    sent: "Report sent!",
    sentDetail:
      "Our support team usually replies in about 4 hours during support hours. We’ll notify you when they do.",
  },
  incorrect: {
    title: "Wrong information",
    description: "Tell us which record is wrong and what’s wrong with it.",
    placeholder: "Give details to what’s wrong…",
    sent: "Report sent!",
    sentDetail:
      "The facility usually checks your record within 5 working days. We’ll tell you what changed.",
  },
  access: {
    title: "Unexpected access",
    description: "Tell us which access you didn’t expect and what you’d like us to do.",
    placeholder: "Add anything that helps us look into it",
    sent: "Report sent!",
    sentDetail:
      "Our Privacy team usually checks access within 5 working days. We’ll tell you what they find.",
  },
};

type TitleFields = Pick<SupportReport, "kind" | "topic" | "problem" | "who" | "facility"> & {
  /** The record's name, without its date. */
  recordName: string | null;
};

/** A report's one-line title: "Wrong date on Lipid profile", "Unknown access by Dr. John Doe". */
export function reportTitle(report: TitleFields) {
  const record = report.recordName ?? "my record";
  switch (report.kind) {
    case "incorrect":
      if (report.problem === "It’s not mine") return `${record} isn’t mine`;
      if (report.problem === "Wrong result or value") return `Wrong result on ${record}`;
      return report.problem && report.problem !== "Other"
        ? `${report.problem} on ${record}`
        : `Problem with ${record}`;
    case "access":
      return report.who
        ? `Unknown access by ${report.who}`
        : `Unknown access${report.facility ? ` at ${report.facility}` : ""}`;
    case "problem":
      return report.topic && report.topic !== "Other"
        ? `Problem with ${report.topic}`
        : "Problem with the app";
    case "message":
      return report.topic ? `Question about ${report.topic}` : "Message to support";
  }
}

/**
 * "RP-20481 · Sent 2 Nov 2026"; `short` drops the year ("Sent 2 Nov"), `withTime` adds the time
 * ("Sent 2 Nov 2026, 9:14 AM").
 */
export function reportLine(report: SupportReport, style: "short" | "day" | "withTime" = "day") {
  const at = new Date(report.sentAt);
  const sent =
    style === "short"
      ? formatDayMonth(at)
      : style === "withTime"
        ? formatDateCommaTime(at)
        : formatDay(at);
  return `${report.reference} · Sent ${sent}`;
}

export const isResolved = (report: SupportReport) => report.resolvedAt !== null;

/** Messages to support are "In progress"; reports are "In review" until resolved. */
export function reportStatus(report: SupportReport) {
  if (isResolved(report)) return { label: "Resolved", tone: "success" } as const;
  return report.kind === "message"
    ? ({ label: "In progress", tone: "brand" } as const)
    : ({ label: "In review", tone: "warning" } as const);
}

/** Reports (not messages to support) go back to "Report a problem"; messages to Help & support. */
export const isProblemReport = (report: SupportReport) => report.kind !== "message";

const stamp = (at: string) => `${formatDayMonth(new Date(at))}, ${formatTime(new Date(at))}`;

/**
 * How far a report has got. A wrong record goes to its facility to check, unknown access to
 * DocuHealth's Privacy team, and anything else to the support team, who reply.
 */
export function reportSteps(report: SupportReport): ProgressStep[] {
  const checkHint = "Usually takes up to 5 working days";
  // `ongoing`: its time is when it started, so it stays current until the next step happens.
  const steps: { label: string; at: string | null; detail: string; ongoing?: boolean }[] =
    report.kind === "incorrect"
      ? [
          { label: "Report sent", at: report.sentAt, detail: "" },
          {
            label: `Sent to ${report.facility ?? "the facility"}`,
            at: report.forwardedAt,
            detail: "",
          },
          { label: "Facility is checking your record", at: report.reviewedAt, detail: checkHint },
          { label: "Resolved", at: report.resolvedAt, detail: "We’ll tell you what changed" },
        ]
      : report.kind === "access"
        ? [
            { label: "Report sent", at: report.sentAt, detail: "" },
            { label: "Sent to DocuHealth Privacy team", at: report.forwardedAt, detail: "" },
            { label: "Access checked", at: report.reviewedAt, detail: checkHint },
            { label: "Resolved", at: report.resolvedAt, detail: "We’ll tell you what they found" },
          ]
        : [
            { label: "Report sent", at: report.sentAt, detail: "" },
            {
              label: "Support team is looking into it",
              at: report.forwardedAt,
              detail: "",
              ongoing: true,
            },
            { label: "Replied", at: report.reviewedAt, detail: "We’ll notify you when they reply" },
            { label: "Resolved", at: report.resolvedAt, detail: "We’ll tell you what changed" },
          ];
  const done = steps.map(
    (step, index) =>
      isResolved(report) || (step.at !== null && (!step.ongoing || steps[index + 1]?.at != null)),
  );
  const current = done.indexOf(false);
  return steps.map((step, index) => ({
    label: step.label,
    state: done[index] ? "done" : index === current ? "current" : "pending",
    // The checking step keeps its hint; the others say when they happened, else what to expect.
    detail: step.at && step.detail !== checkHint ? stamp(step.at) : step.detail,
  }));
}

/** The "Your report" rows: what the patient told us, by kind. */
export function reportRows(report: SupportReport): [string, string | null][] {
  const files = report.attachments;
  const attachments: [string, string][] =
    files.length > 0
      ? [
          [
            report.kind === "problem"
              ? "Screenshots"
              : files.length > 1
                ? "Attachments"
                : "Attachment",
            files.join(", "),
          ],
        ]
      : [];
  const tail: [string, string][] = [
    ...(report.message ? [["Your message", report.message] as [string, string]] : []),
    ...report.notes.map((note): [string, string] => [
      `Added ${formatDayMonth(new Date(note.at))}`,
      note.message,
    ]),
  ];
  switch (report.kind) {
    case "incorrect":
      return [
        ["Record", report.record],
        ["Facility", report.facility],
        ["Problem", report.problem],
        ...attachments,
        ...tail,
      ];
    case "access":
      return [
        ["Who", report.who],
        ["Facility", report.facility],
        ["When", report.when ? formatDateCommaTime(new Date(report.when)) : null],
        ...(report.problem ? [["You asked us to", report.problem] as [string, string]] : []),
        ...tail,
      ];
    case "problem":
      return [
        ["Where", report.topic],
        ...(report.device ? [["Device", report.device] as [string, string]] : []),
        ...attachments,
        ...tail,
      ];
    case "message":
      return [["Record", report.topic], ...attachments, ...tail];
  }
}

/**
 * The browser and device from a user agent, for an app issue: "Safari · iPhone · iOS 26.1",
 * "Chrome · Windows". TODO(content): add the app's version once the build exposes one.
 */
export function deviceLine(userAgent: string) {
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Firefox\//.test(userAgent)
      ? "Firefox"
      : /Chrome\/|CriOS\//.test(userAgent)
        ? "Chrome"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : null;
  const ios = /(iPhone|iPad)[^)]*OS (\d+)[_.](\d+)/.exec(userAgent);
  const android = /Android (\d+(?:\.\d+)?)/.exec(userAgent);
  const system = ios
    ? [ios[1], `iOS ${ios[2]}.${ios[3]}`]
    : android
      ? [`Android ${android[1]}`]
      : /Windows/.test(userAgent)
        ? ["Windows"]
        : /Mac OS X/.test(userAgent)
          ? ["Mac"]
          : /Linux/.test(userAgent)
            ? ["Linux"]
            : [];
  return [browser, ...system].filter(Boolean).join(" · ") || "Unknown device";
}

/** A record the patient can say is wrong: "Lipid profile", "Lab result · ABC Hospital · 12 Oct". */
export type ReportableRecord = {
  id: string;
  name: string;
  /** "Lab result", "Prescription", "Imaging" or "Visit". */
  kind: string;
  facility: string | null;
  at: string | null;
};

/** How a record reads in the report: "Lipid profile · 12 Oct". */
export const recordLabel = (record: ReportableRecord) =>
  record.at ? `${record.name} · ${formatDayMonth(new Date(record.at))}` : record.name;

/** The line under a record's name in the picker: "Lab result · ABC Hospital · 12 Oct". */
export const recordDetail = (record: ReportableRecord) =>
  [record.kind, record.facility, record.at && formatDayMonth(new Date(record.at))]
    .filter(Boolean)
    .join(" · ");

/** Every visit and what was ordered at it (results, imaging, prescriptions), newest first. */
export function reportableRecords(visits: VisitSummary[]): ReportableRecord[] {
  return [...visits]
    .sort((a, b) => compareTimes(b.at, a.at))
    .flatMap((visit) => {
      const of = (kind: string, prefix: string, items: { name: string }[]) =>
        items.map((item, index) => ({
          id: `${prefix}-${visit.id}-${index}`,
          name: item.name,
          kind,
          facility: visit.facility,
          at: visit.at,
        }));
      return [
        ...of("Lab result", "lab", visit.labTests),
        ...of("Imaging", "scan", visit.scans),
        ...of("Prescription", "drug", visit.drugs),
        {
          id: `visit-${visit.id}`,
          name: visit.complaint ?? "Visit",
          kind: "Visit",
          facility: visit.facility,
          at: visit.at,
        },
      ];
    });
}
