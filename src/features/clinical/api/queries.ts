import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { request } from "@/lib/api";
import { keepPreviousPage } from "@/lib/keep-previous-page";
import { recordEventSchema } from "@/features/clinical/api/event-schemas";
import {
  admissionSchema,
  type Chart,
  chartPageSchema,
  checkInSchema,
  clinicalProfileSchema,
  fluidBalanceSchema,
  patientInfoSchema,
  type Visit,
  type VisitList,
  type VisitPage,
  visitCountsSchema,
  visitPageSchema,
  visitKindOf,
  visitRecordPageSchema,
} from "@/features/clinical/api/schemas";

// The doctor's and nurse's shared reads on the real API (docs/api/openapi.json). TODO(api) marks
// workarounds; see docs/backend-gaps-v2-migration.md.

/** @public The doctor and nurse features build their keys on it in later steps. */
export const clinicalKeys = {
  all: ["clinical"] as const,
  profile: () => [...clinicalKeys.all, "profile"] as const,
  visits: (list: VisitList, search: string, page: number) =>
    [...clinicalKeys.all, "visits", list, search, page] as const,
  visitCounts: (search: string) => [...clinicalKeys.all, "visits", "counts", search] as const,
  visit: (kind: Visit["kind"], id: string) => [...clinicalKeys.all, "visit", kind, id] as const,
  patientInfo: (hin: string) => [...clinicalKeys.all, "patient-info", hin] as const,
  chart: (admissionId: string, chart: Chart, page: number) =>
    [...clinicalKeys.all, "chart", admissionId, chart, page] as const,
  fluidBalance: (admissionId: string) =>
    [...clinicalKeys.all, "fluid-balance", admissionId] as const,
  records: (kind: Visit["kind"], id: string, page: number) =>
    [...clinicalKeys.all, "records", kind, id, page] as const,
  event: (id: string, type: string) => [...clinicalKeys.all, "event", id, type] as const,
};

const PATIENTS_URL = "/api/hospital-ops/patients";

export const clinicalProfileQuery = () =>
  queryOptions({
    queryKey: clinicalKeys.profile(),
    queryFn: () => request(clinicalProfileSchema, { url: "/api/auth/staff/profile" }),
  });

export const VISITS_PAGE_SIZE = 10;

/** A page of one list's visits; the search matches names and HINs. */
export const visitListQuery = (list: VisitList, search: string, page: number) =>
  queryOptions({
    queryKey: clinicalKeys.visits(list, search, page),
    queryFn: async (): Promise<VisitPage> => {
      const { count, results } = await request(visitPageSchema(list), {
        url: PATIENTS_URL,
        params: { status: list, search: search || undefined, page, size: VISITS_PAGE_SIZE },
      });
      return { total: count, items: results };
    },
    placeholderData: keepPreviousData,
  });

/** How many patients each list holds, with the same search. */
export const visitCountsQuery = (search: string) =>
  queryOptions({
    queryKey: clinicalKeys.visitCounts(search),
    queryFn: () =>
      request(visitCountsSchema, {
        url: `${PATIENTS_URL}/counts`,
        params: { search: search || undefined },
      }),
    placeholderData: keepPreviousData,
  });

/**
 * One visit, for its patient page: the admission or check-in, wherever it stands now (`list`
 * only says which of the two it is).
 */
export const visitQuery = (list: VisitList, id: string) => {
  const kind = visitKindOf(list);
  return queryOptions({
    queryKey: clinicalKeys.visit(kind, id),
    queryFn: (): Promise<Visit> =>
      kind === "admission"
        ? request(admissionSchema, {
            url: `/api/hospital-ops/admissions/${encodeURIComponent(id)}`,
          })
        : request(checkInSchema, {
            url: `/api/hospital-ops/check-ins/${encodeURIComponent(id)}`,
          }),
  });
};

/** The patient's latest vitals and the drugs they're on. */
export const patientInfoQuery = (hin: string) =>
  queryOptions({
    queryKey: clinicalKeys.patientInfo(hin),
    queryFn: () =>
      request(patientInfoSchema, { url: `/api/patients/${encodeURIComponent(hin)}/info` }),
  });

export const RECORDS_PAGE_SIZE = 10;

/** What was recorded during the visit, newest first. */
export const visitRecordsQuery = (kind: Visit["kind"], id: string, page: number) =>
  queryOptions({
    queryKey: clinicalKeys.records(kind, id, page),
    queryFn: async () => {
      const { count, results } = await request(visitRecordPageSchema, {
        url: `/api/records/${kind === "admission" ? "admissions" : "check-ins"}/${encodeURIComponent(id)}/records`,
        params: { page, size: RECORDS_PAGE_SIZE },
      });
      return { total: count, items: results };
    },
    placeholderData: keepPreviousData,
  });

/** One record from the timeline, in full: `id` is the event's sqid, `type` its `record_type`. */
export const recordEventQuery = (id: string, type: string) =>
  queryOptions({
    queryKey: clinicalKeys.event(id, type),
    queryFn: () =>
      request(recordEventSchema(type), {
        url: `/api/records/events/${encodeURIComponent(id)}`,
      }),
  });

export const CHART_PAGE_SIZE = 10;

/** One of an admission's charts, newest first. */
export const chartQuery = (admissionId: string, chart: Chart, page: number) =>
  queryOptions({
    queryKey: clinicalKeys.chart(admissionId, chart, page),
    queryFn: async () => {
      const { count, results } = await request(chartPageSchema, {
        url: `/api/records/admissions/${encodeURIComponent(admissionId)}/charts/${chart}`,
        params: { page, size: CHART_PAGE_SIZE },
      });
      return { total: count, items: results };
    },
    placeholderData: keepPreviousPage(clinicalKeys.chart(admissionId, chart, page)),
  });

/** Today's fluid balance (from midnight UTC). */
export const fluidBalanceQuery = (admissionId: string) =>
  queryOptions({
    queryKey: clinicalKeys.fluidBalance(admissionId),
    queryFn: () =>
      request(fluidBalanceSchema, {
        url: `/api/records/admissions/${encodeURIComponent(admissionId)}/fluid-balance`,
      }),
  });
