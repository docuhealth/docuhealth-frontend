import type { ReportKind, SupportReport } from "@/features/patient/api/pending-support";
import type { ProgressStep } from "@/features/patient/lib/scans";
import { formatDateCommaTime, formatDay, formatDayMonth, formatTime } from "@/lib/format";
import {
  isTicketOpen,
  type TicketKind,
  type TicketRow,
  ticketStatusLabels,
  ticketTitle,
} from "@/lib/support-tickets";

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
};

/** A report's one-line title: "Problem with Sign in", "Question about Bills & payments". */
export function reportTitle({ kind, topic }: Pick<SupportReport, "kind" | "topic">) {
  if (kind === "message") return topic ? `Question about ${topic}` : "Message to support";
  return topic && topic !== "Other" ? `Problem with ${topic}` : "Problem with the app";
}

/** Anything the patient sent, as the lists show it. */
export type ReportSummary = {
  id: string;
  kind: ReportKind | TicketKind;
  reference: string;
  title: string;
  sentAt: string;
  status: { label: string; tone: "success" | "warning" | "brand" | "info" | "neutral" };
  open: boolean;
};

export const reportSummary = (report: SupportReport): ReportSummary => ({
  id: report.id,
  kind: report.kind,
  reference: report.reference,
  title: report.title,
  sentAt: report.sentAt,
  status: reportStatus(report),
  open: !isResolved(report),
});

/** A ticket's status, colored for the patient's own tag. */
export const ticketTag = (status: TicketRow["status"]) => ({
  label: ticketStatusLabels[status],
  tone: (
    { sent: "info", under_review: "warning", resolved: "success", withdrawn: "neutral" } as const
  )[status],
});

export const ticketSummary = (ticket: TicketRow): ReportSummary => ({
  id: ticket.id,
  kind: ticket.kind,
  reference: ticket.reference,
  title: ticketTitle(ticket),
  sentAt: ticket.sentAt,
  status: ticketTag(ticket.status),
  open: isTicketOpen(ticket.status),
});

/**
 * "RP-20481 · Sent 2 Nov 2026"; `short` drops the year ("Sent 2 Nov"), `withTime` adds the time
 * ("Sent 2 Nov 2026, 9:14 AM").
 */
export function reportLine(
  report: Pick<ReportSummary, "reference" | "sentAt">,
  style: "short" | "day" | "withTime" = "day",
) {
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

/** Messages to support are "In progress"; app problems are "In review" until resolved. */
function reportStatus(report: SupportReport) {
  if (isResolved(report)) return { label: "Resolved", tone: "success" } as const;
  return report.kind === "message"
    ? ({ label: "In progress", tone: "brand" } as const)
    : ({ label: "In review", tone: "warning" } as const);
}

/** Reports (not messages to support) go back to "Report a problem"; messages to Help & support. */
export const isProblemReport = (report: Pick<ReportSummary, "kind">) => report.kind !== "message";

const stamp = (at: string) => `${formatDayMonth(new Date(at))}, ${formatTime(new Date(at))}`;

/** How far a message or app problem has got: support picks it up, replies and resolves it. */
export function reportSteps(report: SupportReport): ProgressStep[] {
  // `ongoing`: its time is when it started, so it stays current until the next step happens.
  const steps: { label: string; at: string | null; detail: string; ongoing?: boolean }[] = [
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
    // When it happened, else what to expect.
    detail: step.at ? stamp(step.at) : step.detail,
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
