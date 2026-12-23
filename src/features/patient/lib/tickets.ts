import type { TicketOptions } from "@/features/patient/api/support-tickets";
import type { TimelineItem } from "@/features/patient/api/records";
import type { ProgressStep } from "@/features/patient/lib/scans";
import { recordEntry } from "@/features/patient/lib/timeline";
import { formatDateCommaTime, formatDayMonth, formatTime } from "@/lib/format";
import { problemLabel, type TicketDetail, type TicketKind } from "@/lib/support-tickets";

// The patient's reports to a facility or DocuHealth (`api/support-tickets.ts`).

/** How each kind of report reads in its dialog and once sent. */
export const ticketCopy: Record<
  TicketKind,
  { title: string; description: string; sentDetail: string }
> = {
  incorrect_information: {
    title: "Wrong information",
    description: "Tell us which record is wrong and what’s wrong with it.",
    sentDetail: "We’ll notify you when someone starts checking it, and again when it’s resolved.",
  },
  unknown_access: {
    title: "Unexpected access",
    description: "Tell us which access you didn’t expect.",
    sentDetail: "DocuHealth will check who opened the record and why, and tell you what we find.",
  },
  payment_not_showing: {
    title: "Payment not showing",
    description: "Tell us what you paid for, how much and when.",
    sentDetail: "DocuHealth will look for the payment and tell you what we find.",
  },
};

/** Whether the person can report this; yes until the API says otherwise. */
export const canReport = (options: TicketOptions | undefined, kind: TicketKind) =>
  !options || options.kinds.some(({ code }) => code === kind);

/** A record the patient can say is wrong: "Lipid profile", "Lab result · ABC Hospital · 12 Oct". */
export type ReportableRecord = {
  /** Its id on the timeline, or `PROFILE`. */
  id: string;
  name: string;
  detail: string;
};

/** Stands for the patient's own details in the record picker. */
export const PROFILE = "profile";
export const profileRecord: ReportableRecord = {
  id: PROFILE,
  name: "Personal details",
  detail: "Name, date of birth or gender",
};

const recordKinds: Record<string, string> = {
  vital_signs: "Vital signs",
  soap_note: "Visit",
  drug_record: "Medicine",
  lab_test_result: "Lab result",
  scan_result: "Scan report",
  doctor_discharge_form: "Discharge summary",
};

/** Every record on the timeline, in its order (newest first). Check-ins and stays aren't records. */
export function reportableRecords(items: TimelineItem[]): ReportableRecord[] {
  return items.flatMap(({ record }) => {
    const entry = record && recordEntry(record);
    if (!record || !entry) return [];
    return [
      {
        id: record.id,
        name: entry.title,
        detail: [
          recordKinds[record.type ?? ""],
          record.facility?.name,
          formatDayMonth(new Date(record.at)),
        ]
          .filter(Boolean)
          .join(" · "),
      },
    ];
  });
}

const stamp = (at: string) => `${formatDayMonth(new Date(at))}, ${formatTime(new Date(at))}`;

/** Who answers it: the facility that holds the record, or DocuHealth. */
const answeredBy = (ticket: TicketDetail) =>
  ticket.handler === "platform" ? "DocuHealth" : (ticket.facility ?? "The facility");

/** How far a report has got. */
export function ticketSteps(ticket: TicketDetail): ProgressStep[] {
  const sent: ProgressStep = { label: "Report sent", state: "done", detail: stamp(ticket.sentAt) };
  const who = answeredBy(ticket);
  const over = ticket.status === "resolved" || ticket.status === "withdrawn";
  const review: ProgressStep = {
    label: `${who} is looking into it`,
    state: over ? "done" : "current",
    detail: ticket.reviewedAt ? stamp(ticket.reviewedAt) : "Not started yet",
  };
  if (ticket.status === "withdrawn") {
    return [
      sent,
      ...(ticket.reviewedAt ? [review] : []),
      {
        label: "Withdrawn",
        state: "done",
        detail: ticket.withdrawnAt ? stamp(ticket.withdrawnAt) : "",
      },
    ];
  }
  return [
    sent,
    review,
    {
      label: "Resolved",
      state: ticket.status === "resolved" ? "done" : "pending",
      detail: ticket.resolvedAt ? stamp(ticket.resolvedAt) : "We’ll tell you what they found",
    },
  ];
}

/** The "Your report" rows: what the patient told us, by kind. */
export function ticketRows(ticket: TicketDetail): [string, string | null][] {
  const message: [string, string][] = ticket.message ? [["Your message", ticket.message]] : [];
  switch (ticket.kind) {
    case "incorrect_information":
      return [
        ["Record", ticket.recordLabel ?? (ticket.aboutProfile ? profileRecord.name : null)],
        ...(ticket.record
          ? [["Added", `${ticket.record.type}, ${formatDateCommaTime(new Date(ticket.record.at))}`]]
          : ([] as [string, string][])),
        ...(ticket.facility ? [["Facility", ticket.facility]] : ([] as [string, string][])),
        ["Problem", problemLabel(ticket.problem)],
        ...message,
      ] as [string, string | null][];
    case "unknown_access":
      return [
        ["Who", ticket.access?.who ?? null],
        ["What they did", ticket.access?.did ?? null],
        ["Facility", ticket.access?.facility ?? ticket.facility],
        ["When", ticket.access ? formatDateCommaTime(new Date(ticket.access.at)) : null],
        ...message,
      ];
    case "payment_not_showing":
      return message;
  }
}
