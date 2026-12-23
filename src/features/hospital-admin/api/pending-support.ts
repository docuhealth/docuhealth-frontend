import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";
import type { Period } from "@/lib/period";

// TODO(api): the hospital's own support tickets with the DocuHealth team. The API's support
// tickets (PR 299) are the other way round: a patient's report to a facility or to DocuHealth. It
// has nothing for a facility to open a ticket, talk in it, resolve it or reopen it
// (docs/backend-gaps-v2-migration.md, "Hospital admin's Help & Support").
// On the mock dev server (`npm run dev`) all of this comes from
// src/mocks/hospital-admin-support.ts; on staging and live the list is empty and sending fails
// with "… isn't available yet". When the endpoints land, point these at the real paths.

const PENDING = "/api/pending/facility/support/tickets";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** An action on the mock server in dev; everywhere else it fails, saying `what` can't be done yet. */
function pendingAction<T extends z.ZodType>(schema: T, what: string, path: string, data?: unknown) {
  if (!mocked()) return Promise.reject(new NotAvailableYetError(what));
  return request(schema, { method: "POST", url: `${PENDING}${path}`, data });
}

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

export const ticketStatusLabels = {
  submitted: "Submitted",
  in_progress: "In progress",
  resolved: "Resolved",
} as const;
export type TicketStatus = keyof typeof ticketStatusLabels;

export const ticketTabLabels = { all: "All tickets", open: "Open", resolved: "Resolved" } as const;
export type TicketTab = keyof typeof ticketTabLabels;

export const ticketSortLabels = { latest: "Latest", oldest: "Oldest" } as const;
export type TicketSort = keyof typeof ticketSortLabels;

const keysOf = <T extends string>(labels: Record<T, string>) =>
  z.enum(Object.keys(labels) as [T, ...T[]]);

const ticketSchema = z.object({
  /** The number people quote: "108169887". */
  id: z.string(),
  title: z.string(),
  category: keysOf(ticketCategoryLabels),
  urgency: keysOf(ticketUrgencyLabels),
  status: keysOf(ticketStatusLabels),
  submittedBy: z.string(),
  submittedAt: z.string(),
  updatedAt: z.string(),
  /** Support has answered since the hospital last opened the ticket. */
  newReply: z.boolean(),
});
export type SupportTicket = z.output<typeof ticketSchema>;

const attachmentSchema = z.object({ name: z.string(), size: z.number() });
/** Only a file's name and size: there's nowhere to upload it yet. */
export type TicketAttachment = z.output<typeof attachmentSchema>;

const ticketMessageSchema = z.object({
  id: z.string(),
  from: z.enum(["facility", "support"]),
  sender: z.string(),
  /** The signed-in admin wrote it. */
  mine: z.boolean(),
  sentAt: z.string(),
  body: z.string(),
  attachment: attachmentSchema.nullable(),
});
export type TicketMessage = z.output<typeof ticketMessageSchema>;

const ticketDetailSchema = ticketSchema.extend({
  description: z.string(),
  /** "Admin". */
  submitterRole: z.string(),
  followUpEmail: z.string(),
  /** Asked to be emailed when support replies. */
  emailReplies: z.boolean(),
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
});
export type SupportTicketDetail = z.output<typeof ticketDetailSchema>;

const ticketListSchema = z.object({
  items: z.array(ticketSchema),
  /** How many the open tab holds, on every page. */
  total: z.number(),
  /** Each tab's, for the same search and period. */
  counts: z.object({ all: z.number(), open: z.number(), resolved: z.number() }),
});

export const TICKETS_PAGE_SIZE = 10;

export type TicketListParams = {
  tab: TicketTab;
  search: string;
  period: Period | "all";
  sort: TicketSort;
  page: number;
};

const supportKeys = {
  all: ["hospital-admin", "pending", "support"] as const,
  list: (params: TicketListParams) => [...supportKeys.all, "list", params] as const,
  detail: (id: string) => [...supportKeys.all, "detail", id] as const,
};

/** One page of the hospital's tickets, by tab, searched by title or number. */
export const ticketListQuery = (params: TicketListParams) =>
  queryOptions({
    queryKey: supportKeys.list(params),
    queryFn: () =>
      mocked()
        ? request(ticketListSchema, {
            url: PENDING,
            params: { ...params, pageSize: TICKETS_PAGE_SIZE },
          })
        : { items: [], total: 0, counts: { all: 0, open: 0, resolved: 0 } },
    placeholderData: keepPreviousData,
    // Opening a ticket takes its "New reply" off, so coming back asks again.
    staleTime: 0,
  });

/** One ticket with its conversation, checked for replies every 30 seconds while it's open. */
export const ticketDetailQuery = (id: string) =>
  queryOptions({
    queryKey: supportKeys.detail(id),
    queryFn: () =>
      mocked()
        ? request(ticketDetailSchema, { url: `${PENDING}/${encodeURIComponent(id)}` })
        : Promise.reject(new NotAvailableYetError("This ticket")),
    refetchInterval: 30_000,
  });

/** What every change to a ticket does next: show it as it now is, and refresh the lists. */
function useShowTicket() {
  const queryClient = useQueryClient();
  return (ticket: SupportTicketDetail) => {
    queryClient.setQueryData(ticketDetailQuery(ticket.id).queryKey, ticket);
    return queryClient.invalidateQueries({ queryKey: [...supportKeys.all, "list"] });
  };
}

export type NewTicket = Pick<
  SupportTicketDetail,
  "category" | "title" | "description" | "urgency" | "attachment" | "emailReplies"
>;

/** Send a request to the DocuHealth team; resolves to its ticket. */
export function useSendTicket() {
  const showTicket = useShowTicket();
  return useMutation({
    mutationFn: (ticket: NewTicket) =>
      pendingAction(ticketDetailSchema, "Sending a support request", "", ticket),
    onSuccess: showTicket,
  });
}

export function useReplyToTicket(id: string) {
  const showTicket = useShowTicket();
  return useMutation({
    mutationFn: (reply: { message: string; attachment: TicketAttachment | null }) =>
      pendingAction(ticketDetailSchema, "Replying to support", `/${id}/messages`, reply),
    onSuccess: showTicket,
  });
}

export function useResolveTicket(id: string) {
  const showTicket = useShowTicket();
  return useMutation({
    mutationFn: () => pendingAction(ticketDetailSchema, "Resolving a ticket", `/${id}/resolve`),
    onSuccess: showTicket,
  });
}

/** Back to In progress, with what's still going wrong as a message. */
export function useReopenTicket(id: string) {
  const showTicket = useShowTicket();
  return useMutation({
    mutationFn: (message: string) =>
      pendingAction(ticketDetailSchema, "Reopening a ticket", `/${id}/reopen`, { message }),
    onSuccess: showTicket,
  });
}
