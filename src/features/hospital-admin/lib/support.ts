import { z } from "zod";
import type { ProgressStep } from "@/components/dashboard/progress-steps";
import {
  type SupportTicketDetail,
  type TicketAttachment,
  type TicketCategory,
  ticketCategoryLabels,
  type TicketMessage,
  type TicketStatus,
  type TicketUrgency,
  ticketUrgencyLabels,
} from "@/features/hospital-admin/api/pending-support";
import { formatDateCommaTime, formatDay } from "@/lib/format";

/** Each status's color, on its tags and its card. */
export const ticketTones = {
  submitted: "warning",
  in_progress: "info",
  resolved: "success",
} as const satisfies Record<TicketStatus, string>;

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

const required = (message: string) => z.string().trim().min(1, message);

/** The Send request form. */
export const ticketFormSchema = z.object({
  // Empty until one is picked, so the selects can start blank.
  category: z
    .string()
    .pipe(
      z.enum(
        Object.keys(ticketCategoryLabels) as [TicketCategory, ...TicketCategory[]],
        "Select an issue",
      ),
    ),
  title: required("Give your request a title"),
  description: required("Describe the issue"),
  urgency: z
    .string()
    .pipe(
      z.enum(
        Object.keys(ticketUrgencyLabels) as [TicketUrgency, ...TicketUrgency[]],
        "Select how urgent it is",
      ),
    ),
  attachment: z
    .instanceof(File)
    .nullable()
    .superRefine((file, context) => {
      const problem = file && attachmentProblem(file);
      if (problem) context.addIssue({ code: "custom", message: problem });
    }),
  emailReplies: z.boolean(),
});
export type TicketFormInput = z.input<typeof ticketFormSchema>;
export type TicketFormValues = z.output<typeof ticketFormSchema>;

const at = (time: string) => formatDateCommaTime(new Date(time));

/**
 * A ticket's steps so far and still to come. One closed early (the hospital marked it resolved
 * before support got to it) leaves out the steps that never happened.
 */
export function ticketSteps(ticket: SupportTicketDetail): ProgressStep[] {
  const resolved = ticket.status === "resolved";
  const submitted: ProgressStep = {
    title: "Ticket submitted",
    detail: `${at(ticket.submittedAt)} · ${ticket.submittedBy}`,
    state: "done",
  };
  const review: ProgressStep | false = ticket.reviewedAt
    ? {
        title: "Under review",
        detail: `${at(ticket.reviewedAt)} · DocuHealth Support`,
        state: "done",
      }
    : !resolved && {
        title: "Under review",
        detail: "Support will look into it soon",
        state: "current",
      };
  const fix: ProgressStep | false = ticket.fixedAt
    ? {
        title: "Fix rolled out",
        detail: [at(ticket.fixedAt), ticket.fixNote].filter(Boolean).join(" · "),
        state: "done",
      }
    : !resolved && {
        title: "Fix in progress",
        detail: ticket.reviewedAt
          ? (ticket.fixNote ?? "Support is working on a fix")
          : "After support has looked into it",
        state: ticket.reviewedAt ? "current" : "upcoming",
      };
  const end: ProgressStep = ticket.resolvedAt
    ? {
        title: "Resolved",
        detail: `${at(ticket.resolvedAt)} · Still an issue? Reopen this ticket`,
        state: "done",
      }
    : { title: "Resolved", detail: "Not resolved yet", state: "upcoming" };

  return [submitted, review, fix, end].filter((step) => step !== false);
}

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
