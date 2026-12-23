import { z } from "zod";
import { formatDay } from "@/lib/format";

// A hospital's support tickets with the DocuHealth team, as both sides read them: the hospital's
// Help & Support (features/hospital-admin) and DocuHealth's support desk (features/support-desk).
// Patients' reports are something else: src/lib/support-tickets.ts.

export const ticketCategoryLabels = {
  patient_records: "Patient records",
  appointments: "Appointments",
  lab_results: "Lab results",
  radiology_results: "Radiology results",
  staff_accounts: "Staff accounts",
  wallet: "Wallet",
  messages: "Messages",
  other: "Something else",
} as const;
export type TicketCategory = keyof typeof ticketCategoryLabels;

export const ticketUrgencyLabels = { low: "Low", medium: "Medium", high: "High" } as const;
export type TicketUrgency = keyof typeof ticketUrgencyLabels;

const ticketStatuses = ["submitted", "in_progress", "resolved"] as const;
export type TicketStatus = (typeof ticketStatuses)[number];

/** Each status's color, on its tags and its card. */
export const ticketTones = {
  submitted: "warning",
  in_progress: "info",
  resolved: "success",
} as const satisfies Record<TicketStatus, string>;

export const ticketSortLabels = { latest: "Latest", oldest: "Oldest" } as const;
export type TicketSort = keyof typeof ticketSortLabels;

const keysOf = <T extends string>(labels: Record<T, string>) =>
  z.enum(Object.keys(labels) as [T, ...T[]]);

export const ticketCategorySchema = keysOf(ticketCategoryLabels);

/** What every ticket has in a list, whoever's reading. */
export const ticketFields = {
  /** The number people quote: "108169887". */
  id: z.string(),
  title: z.string(),
  category: ticketCategorySchema,
  urgency: keysOf(ticketUrgencyLabels),
  status: z.enum(ticketStatuses),
  submittedBy: z.string(),
  submittedAt: z.string(),
  updatedAt: z.string(),
};

const ticketSummarySchema = z.object(ticketFields);
export type TicketSummary = z.output<typeof ticketSummarySchema>;

const attachmentSchema = z.object({ name: z.string(), size: z.number() });
/** Only a file's name and size: there's nowhere to upload it yet. */
export type TicketAttachment = z.output<typeof attachmentSchema>;

/** A message with one file if it helps, on its way to the other side. */
export type TicketReply = { message: string; attachment: TicketAttachment | null };

const ticketMessageSchema = z.object({
  id: z.string(),
  from: z.enum(["facility", "support"]),
  sender: z.string(),
  /** The signed-in person wrote it. */
  mine: z.boolean(),
  sentAt: z.string(),
  body: z.string(),
  attachment: attachmentSchema.nullable(),
});
export type TicketMessage = z.output<typeof ticketMessageSchema>;

/** What an open ticket has besides `ticketFields`. */
export const ticketDetailFields = {
  description: z.string(),
  /** "Admin". */
  submitterRole: z.string(),
  followUpEmail: z.string(),
  attachment: attachmentSchema.nullable(),
  /** Who last changed it: "DocuHealth Support", or someone at the hospital. */
  updatedBy: z.string(),
  reviewedAt: z.string().nullable(),
  fixedAt: z.string().nullable(),
  /** What support found or did, in a line. */
  fixNote: z.string().nullable(),
  resolvedAt: z.string().nullable(),
  resolvedBy: z.string().nullable(),
  /** Oldest first, starting with the description. */
  messages: z.array(ticketMessageSchema),
};

const ticketDetailsSchema = z.object({ ...ticketFields, ...ticketDetailFields });
export type TicketDetails = z.output<typeof ticketDetailsSchema>;

const ATTACHMENT_TYPES = ["image/png", "image/jpeg", "application/pdf"];
export const ATTACHMENT_ACCEPT = ".png,.jpg,.jpeg,.pdf";
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** Why a file can't be attached, if it can't. */
export function attachmentProblem(file: File) {
  if (!ATTACHMENT_TYPES.includes(file.type)) return "Attach a PNG, JPG or PDF";
  if (file.size > MAX_ATTACHMENT_BYTES) return "The file must be 10MB or less";
  return undefined;
}

export const attachmentOf = (file: File | null): TicketAttachment | null =>
  file && { name: file.name, size: file.size };

/** The conversation split by day, oldest first, for the date lines between messages. */
export function messagesByDay(messages: TicketMessage[]) {
  const days: { day: string; messages: TicketMessage[] }[] = [];
  for (const message of messages) {
    const day = formatDay(new Date(message.sentAt));
    const last = days.at(-1);
    if (last?.day === day) last.messages.push(message);
    else days.push({ day, messages: [message] });
  }
  return days;
}
