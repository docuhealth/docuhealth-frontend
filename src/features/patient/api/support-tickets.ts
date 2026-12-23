import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { z } from "zod";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { paginated, request } from "@/lib/api";
import { FRESH_LINKS } from "@/lib/private-files";
import { ticketDetail, ticketDetailFields, ticketFields, ticketRow } from "@/lib/support-tickets";

// The patient's reports (`/api/support/tickets/mine`, PR 299): wrong information in the record,
// access they don't recognise, and a payment that isn't showing. All take `X-Acting-For`: a
// guardian reports for a dependant (but not a payment), a proxy what their powers cover.

const TICKETS = "/api/support/tickets/mine";
const PAGE = { page: 1, size: 100 } as const;

const ticketKeys = {
  all: ["patient", "support-tickets"] as const,
  options: ["patient", "support-tickets", "options"] as const,
  list: ["patient", "support-tickets", "list"] as const,
  detail: (id: string) => ["patient", "support-tickets", "detail", id] as const,
};

const option = z.object({
  code: z.string(),
  label: z.string(),
  /** What it can be about: "record", "profile" or "access_entry"; more may come. */
  about: z.array(z.string()).catch([]),
});
const optionsSchema = z.object({ kinds: z.array(option), problems: z.array(option) });
export type TicketOptions = z.output<typeof optionsSchema>;

/** What the signed-in patient can report about whoever they're viewing. */
export const ticketOptionsQuery = () =>
  queryOptions({
    queryKey: ticketKeys.options,
    queryFn: () => request(optionsSchema, { url: `${TICKETS}/options`, headers: actingHeaders() }),
    staleTime: 10 * 60_000,
  });

/** The latest 100 reports, newest first. */
export const myTicketsQuery = () =>
  queryOptions({
    queryKey: ticketKeys.list,
    queryFn: () =>
      request(paginated(z.object(ticketFields).transform(ticketRow)), {
        url: TICKETS,
        params: PAGE,
        headers: actingHeaders(),
      }),
    select: (page) => page.items,
  });

const detailSchema = z.object(ticketDetailFields).transform(ticketDetail);

export const myTicketQuery = (id: string) =>
  queryOptions({
    queryKey: ticketKeys.detail(id),
    queryFn: () =>
      request(detailSchema, {
        url: `${TICKETS}/${encodeURIComponent(id)}`,
        headers: actingHeaders(),
      }),
    ...FRESH_LINKS,
  });

/** A new report: only its own kind's fields may be sent, anything else is refused. */
export type NewTicket =
  | {
      kind: "incorrect_information";
      /** The record's id on the timeline; null for the patient's own name, birthday or gender. */
      recordId: string | null;
      recordLabel: string;
      problem: string;
      message: string;
    }
  | { kind: "unknown_access"; accessId: string; message: string }
  | { kind: "payment_not_showing"; message: string; files: File[] };

/** The longest name of a record. */
const LABEL_MAX = 100;

function ticketBody(ticket: NewTicket) {
  const message = ticket.message || undefined;
  switch (ticket.kind) {
    case "incorrect_information":
      return {
        kind: ticket.kind,
        ...(ticket.recordId ? { record: ticket.recordId } : { about_profile: true }),
        problem: ticket.problem,
        record_label: ticket.recordLabel.slice(0, LABEL_MAX),
        message,
      };
    case "unknown_access":
      return { kind: ticket.kind, access_entry: ticket.accessId, message };
    case "payment_not_showing": {
      if (ticket.files.length === 0) return { kind: ticket.kind, message };
      const data = new FormData();
      data.append("kind", ticket.kind);
      data.append("message", ticket.message);
      for (const file of ticket.files) data.append("attachments", file);
      return data;
    }
  }
}

/** Sends a report; resolves to it, with its reference. */
export function useFileTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ticket: NewTicket) => {
      const data = ticketBody(ticket);
      return request(detailSchema, {
        method: "POST",
        url: TICKETS,
        data,
        headers: {
          ...actingHeaders(),
          // The client defaults to JSON; let the browser set the multipart boundary.
          ...(data instanceof FormData ? { "Content-Type": "multipart/form-data" } : {}),
        },
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ticketKeys.all }),
  });
}

const duplicate = z.object({ sqid: z.string(), reference: z.string() });

/** The report already open about the same thing, when that's why a new one was refused. */
export function alreadyReported(error: unknown) {
  const { data } = duplicate.safeParse(isAxiosError(error) ? error.response?.data : null);
  return data ? { id: data.sqid, reference: data.reference } : null;
}

export function useWithdrawTicket(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      request(z.unknown(), {
        method: "POST",
        url: `${TICKETS}/${encodeURIComponent(id)}/withdraw`,
        headers: actingHeaders(),
      }),
    // Also after a refusal: it may have been resolved meanwhile.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ticketKeys.all }),
  });
}
