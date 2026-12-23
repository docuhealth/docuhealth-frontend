import { z } from "zod";
import type { TagTone } from "@/components/dashboard/tag";
import { personSchema } from "@/lib/clinical";
import { privateFiles } from "@/lib/private-files";
import { optionalText, text } from "@/lib/staff-profile";

// A patient's report (`/api/support/tickets`, PR 299): wrong information in their record, access
// they don't recognise, or a payment that isn't showing. The patient's side
// (features/patient) and the queue of whoever answers it (features/support-reports) read the same
// fields.

const ticketKinds = ["incorrect_information", "unknown_access", "payment_not_showing"] as const;
export type TicketKind = (typeof ticketKinds)[number];

export const ticketStatuses = ["sent", "under_review", "resolved", "withdrawn"] as const;
export type TicketStatus = (typeof ticketStatuses)[number];

export const ticketStatusLabels = {
  sent: "Sent",
  under_review: "In review",
  resolved: "Resolved",
  withdrawn: "Withdrawn",
} as const satisfies Record<TicketStatus, string>;

export const ticketStatusTones = {
  sent: "info",
  under_review: "warning",
  resolved: "success",
  withdrawn: "neutral",
} as const satisfies Record<TicketStatus, TagTone>;

/** Still being looked at: it can be reviewed, resolved or withdrawn. */
export const isTicketOpen = (status: TicketStatus) =>
  status === "sent" || status === "under_review";

const facilityName = z
  .object({ name: text })
  .nullish()
  .transform((info) => info?.name || null);

/** What every list row and the report itself have. */
export const ticketFields = {
  sqid: z.string(),
  /** "RP-12345678", or "SP-12345678" for a payment. */
  reference: z.string(),
  kind: z.enum(ticketKinds),
  status: z.enum(ticketStatuses),
  /** Its code; empty for a report that names no problem. */
  problem: optionalText,
  /** What the patient's screen called the record. Not on the rows of the staff's queue. */
  record_label: optionalText,
  facility_info: facilityName,
  created_at: z.string(),
  under_review_at: optionalText,
  resolved_at: optionalText,
  withdrawn_at: optionalText,
};

/** What only the report itself has. */
export const ticketDetailFields = {
  ...ticketFields,
  message: optionalText,
  handler: z.enum(["facility", "platform"]),
  about_profile: z.boolean().catch(false),
  record_info: z.object({ record_type: optionalText, created_at: z.string() }).nullish(),
  access_entry_info: z
    .object({
      action: z.string(),
      staff_info: personSchema,
      actor_info: personSchema,
      facility_info: facilityName,
      created_at: z.string(),
    })
    .nullish(),
  attachments: z.array(z.unknown()).nullish(),
  resolution_note: optionalText,
};

const rowSchema = z.object(ticketFields);
const detailSchema = z.object(ticketDetailFields);

/** A report as a list shows it. */
export const ticketRow = (row: z.output<typeof rowSchema>) => ({
  id: row.sqid,
  reference: row.reference,
  kind: row.kind,
  status: row.status,
  problem: row.problem,
  recordLabel: row.record_label,
  facility: row.facility_info,
  sentAt: row.created_at,
  reviewedAt: row.under_review_at,
  resolvedAt: row.resolved_at,
  withdrawnAt: row.withdrawn_at,
});

export const ticketDetail = (ticket: z.output<typeof detailSchema>) => ({
  ...ticketRow(ticket),
  message: ticket.message,
  /** Who answers it: the facility that holds the record, or DocuHealth. */
  handler: ticket.handler,
  aboutProfile: ticket.about_profile,
  record: ticket.record_info
    ? { type: recordTypeLabel(ticket.record_info.record_type), at: ticket.record_info.created_at }
    : null,
  access: ticket.access_entry_info
    ? {
        did: accessActionLabel(ticket.access_entry_info.action),
        who: ticket.access_entry_info.staff_info ?? ticket.access_entry_info.actor_info,
        facility: ticket.access_entry_info.facility_info,
        at: ticket.access_entry_info.created_at,
      }
    : null,
  // The links last 15 minutes: read the report again for new ones.
  attachments: privateFiles(ticket.attachments, ticket.sqid),
  resolutionNote: ticket.resolution_note,
});
export type TicketRow = ReturnType<typeof ticketRow>;
export type TicketDetail = ReturnType<typeof ticketDetail>;

/** The longest message, or resolution note. */
export const TICKET_TEXT_MAX = 500;

/** "Wrong date on Lipid profile", "Unknown access at LUTH", "Payment not showing". */
export function ticketTitle(
  ticket: Pick<TicketRow, "kind" | "problem" | "recordLabel" | "facility">,
  /** What to call a record the report doesn't name. */
  record = "my record",
) {
  const name = ticket.recordLabel ?? record;
  switch (ticket.kind) {
    case "incorrect_information": {
      const wrong: Record<string, string> = {
        not_mine: `${name} isn’t mine`,
        wrong_value: `Wrong result on ${name}`,
        wrong_date: `Wrong date on ${name}`,
        wrong_provider: `Wrong doctor or facility on ${name}`,
      };
      return wrong[ticket.problem ?? ""] ?? `Problem with ${name}`;
    }
    case "unknown_access":
      return ticket.facility ? `Unknown access at ${ticket.facility}` : "Unknown access";
    case "payment_not_showing":
      return "Payment not showing";
  }
}

const sentence = (code: string) =>
  code.charAt(0).toUpperCase() + code.slice(1).toLowerCase().replaceAll("_", " ");

const recordTypeLabels: Record<string, string> = {
  vital_signs: "Vital signs",
  soap_note: "Consultation note",
  drug_record: "Medicine",
  lab_test_result: "Lab result",
  scan_result: "Scan report",
  doctor_discharge_form: "Discharge summary",
};
const recordTypeLabel = (type: string | null | undefined) =>
  type ? (recordTypeLabels[type] ?? sentence(type)) : "Record";

const accessActionLabels: Record<string, string> = {
  record_viewed: "Opened the record",
  conversation_viewed: "Read a chat",
  record_dispensed: "Dispensed medicine",
  test_result_downloaded: "Downloaded a lab result",
  scan_result_downloaded: "Downloaded a scan report",
  share_accepted: "Accepted a share",
};
const accessActionLabel = (action: string) => accessActionLabels[action] ?? sentence(action);

/** A problem's code in the patient's words; the report form shows the API's own list. */
export const problemLabels: Record<string, string> = {
  not_mine: "It’s not mine",
  wrong_value: "Wrong result or value",
  wrong_date: "Wrong date",
  wrong_provider: "Wrong doctor or facility",
  other: "Something else",
};
export const problemLabel = (code: string | null | undefined) =>
  code ? (problemLabels[code] ?? sentence(code)) : null;
