import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import {
  ticketCategorySchema,
  ticketDetailFields,
  ticketFields,
  type TicketReply,
  type TicketSort,
  type TicketStatus,
} from "@/lib/facility-tickets";
import { NotAvailableYetError } from "@/lib/not-available";
import type { Period } from "@/lib/period";

// TODO(api): DocuHealth's side of the hospitals' support tickets. The API has no tickets from
// hospitals at all yet (docs/backend-gaps-v2-migration.md, "DocuHealth's support desk"), only
// patients' reports (features/support-reports), which the desk already answers for real.
// On the mock dev server (`npm run dev`) all of this comes from src/mocks/facility-tickets.ts; on
// staging and live every list is empty and an action fails with "… isn't available yet".

const PENDING = "/api/pending/support-desk";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(
  schema: T,
  path: string,
  params: Record<string, unknown>,
  empty: z.output<T>,
) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}`, params });
}

export const hospitalPlanLabels = { enterprise: "Enterprise", standard: "Standard" } as const;
export type HospitalPlan = keyof typeof hospitalPlanLabels;
const planSchema = z.enum(Object.keys(hospitalPlanLabels) as [HospitalPlan, ...HospitalPlan[]]);

const ticketSchema = z.object({
  ...ticketFields,
  hospital: z.object({ id: z.string(), name: z.string(), city: z.string(), plan: planSchema }),
  /** Who picked it up; `mine` when it's whoever is signed in. */
  assignee: z.object({ name: z.string(), mine: z.boolean() }).nullable(),
  /** The hospital wrote last on a ticket being worked on, so it's waiting for an answer. */
  hospitalReplied: z.boolean(),
});
export type DeskTicket = z.output<typeof ticketSchema>;

const ticketDetailSchema = ticketSchema.extend(ticketDetailFields);
export type DeskTicketDetail = z.output<typeof ticketDetailSchema>;

const statSchema = z.object({
  count: z.number(),
  /** Against the period before, in percent. */
  change: z.number(),
});
export type DeskStat = z.output<typeof statSchema>;

const overviewSchema = z.object({
  total: statSchema,
  resolved: statSchema,
  inProgress: statSchema,
  unresolved: statSchema,
  /** New tickets and unanswered replies, whatever the period: the most urgent first. */
  attention: z.array(ticketSchema),
});

const issueTypesSchema = z.array(z.object({ category: ticketCategorySchema, count: z.number() }));

export const deskTabLabels = {
  all: "All tickets",
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
} as const;
export type DeskTab = keyof typeof deskTabLabels;

const ticketPageSchema = z.object({
  items: z.array(ticketSchema),
  /** How many the open tab holds, on every page. */
  total: z.number(),
  /** Each tab's, for the same search and hospital. */
  counts: z.object({
    all: z.number(),
    new: z.number(),
    in_progress: z.number(),
    resolved: z.number(),
  }),
});

const hospitalSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  /** Who to talk to there. */
  contact: z.string(),
  email: z.string(),
  plan: planSchema,
  openTickets: z.number(),
  totalTickets: z.number(),
  lastTicketAt: z.string().nullable(),
});
export type DeskHospital = z.output<typeof hospitalSchema>;

const hospitalPageSchema = z.object({
  items: z.array(hospitalSchema),
  total: z.number(),
  counts: z.object({
    all: z.number(),
    open: z.number(),
    enterprise: z.number(),
    standard: z.number(),
  }),
});
export type HospitalTab = keyof z.output<typeof hospitalPageSchema>["counts"];

export type DeskTicketParams = {
  tab: DeskTab;
  search: string;
  /** One hospital's; left out for all of them. */
  hospital: string | undefined;
  sort: TicketSort;
  page: number;
  pageSize: number;
};

export type HospitalParams = {
  tab: HospitalTab;
  search: string;
  plan: HospitalPlan | undefined;
  sort: TicketSort;
  page: number;
  pageSize: number;
};

const keys = {
  all: ["support-desk"] as const,
  tickets: (params: DeskTicketParams) => [...keys.all, "tickets", params] as const,
  ticket: (id: string) => [...keys.all, "ticket", id] as const,
};

const nothing = { count: 0, change: 0 };

/** The headline numbers for a period, and what's waiting for an answer now. */
export const deskOverviewQuery = (period: Period) =>
  queryOptions({
    queryKey: [...keys.all, "overview", period] as const,
    queryFn: () =>
      pendingRequest(
        overviewSchema,
        "/overview",
        { period },
        {
          total: nothing,
          resolved: nothing,
          inProgress: nothing,
          unresolved: nothing,
          attention: [],
        },
      ),
    placeholderData: keepPreviousData,
  });

/** How many tickets a month ("2026-09") had of each category, most first. */
export const issueTypesQuery = (month: string) =>
  queryOptions({
    queryKey: [...keys.all, "issue-types", month] as const,
    queryFn: () => pendingRequest(issueTypesSchema, "/issue-types", { month }, []),
    placeholderData: keepPreviousData,
  });

/** One page of tickets, by tab, searched by title, number or hospital. */
export const deskTicketsQuery = (params: DeskTicketParams) =>
  queryOptions({
    queryKey: keys.tickets(params),
    queryFn: () =>
      pendingRequest(ticketPageSchema, "/tickets", params, {
        items: [],
        total: 0,
        counts: { all: 0, new: 0, in_progress: 0, resolved: 0 },
      }),
    placeholderData: keepPreviousData,
  });

/** How many tickets nobody has picked up, for the menu; asked again every minute. */
export const newTicketCountQuery = () =>
  queryOptions({
    ...deskTicketsQuery({
      tab: "new",
      search: "",
      hospital: undefined,
      sort: "latest",
      page: 1,
      pageSize: 1,
    }),
    select: (page) => page.counts.new,
    refetchInterval: 60_000,
  });

/** One ticket with its conversation, checked for replies every 30 seconds while it's open. */
export const deskTicketQuery = (id: string) =>
  queryOptions({
    queryKey: keys.ticket(id),
    queryFn: () =>
      mocked()
        ? request(ticketDetailSchema, { url: `${PENDING}/tickets/${encodeURIComponent(id)}` })
        : Promise.reject(new NotAvailableYetError("This ticket")),
    refetchInterval: 30_000,
  });

export const deskHospitalsQuery = (params: HospitalParams) =>
  queryOptions({
    queryKey: [...keys.all, "hospitals", params] as const,
    queryFn: () =>
      pendingRequest(hospitalPageSchema, "/hospitals", params, {
        items: [],
        total: 0,
        counts: { all: 0, open: 0, enterprise: 0, standard: 0 },
      }),
    placeholderData: keepPreviousData,
  });

/** Every hospital's name, for the filter over a list of tickets. */
export const hospitalNamesQuery = () =>
  queryOptions({
    ...deskHospitalsQuery({
      tab: "all",
      search: "",
      plan: undefined,
      sort: "latest",
      page: 1,
      pageSize: 200,
    }),
    select: ({ items }) =>
      items.map(({ id, name }) => ({ id, name })).toSorted((a, b) => a.name.localeCompare(b.name)),
  });

export const deskHospitalQuery = (id: string) =>
  queryOptions({
    queryKey: [...keys.all, "hospital", id] as const,
    queryFn: () =>
      mocked()
        ? request(hospitalSchema, { url: `${PENDING}/hospitals/${encodeURIComponent(id)}` })
        : Promise.reject(new NotAvailableYetError("This hospital")),
  });

/** An action on a ticket: the reply shows it as it now is, and every list and number is asked again. */
function useTicketAction<T>(id: string, what: string, path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: T) =>
      mocked()
        ? request(ticketDetailSchema, {
            method: "POST",
            url: `${PENDING}/tickets/${encodeURIComponent(id)}${path}`,
            data,
          })
        : Promise.reject(new NotAvailableYetError(what)),
    onSuccess: (ticket) => {
      queryClient.setQueryData(deskTicketQuery(id).queryKey, ticket);
      return queryClient.invalidateQueries({
        queryKey: keys.all,
        predicate: ({ queryKey }) => queryKey[1] !== "ticket",
      });
    },
  });
}

/** Answers the hospital. The first answer to a new ticket picks it up. */
export const useAnswerTicket = (id: string) =>
  useTicketAction<TicketReply>(id, "Replying to a hospital", "/messages");

/** Moves a ticket on (or back), with a line the hospital reads on it. */
export const useChangeTicketStatus = (id: string) =>
  useTicketAction<{ status: TicketStatus; note: string }>(id, "Changing a ticket", "/status");
