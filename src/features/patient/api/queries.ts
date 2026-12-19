import { queryOptions } from "@tanstack/react-query";
import { paginated, request } from "@/lib/api";
import {
  appointmentSchema,
  drugRecordSchema,
  type DrugStatus,
  timelineEntrySchema,
  visitMetricsSchema,
  visitSummarySchema,
  vitalReadingSchema,
} from "@/features/patient/api/schemas";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { compareTimes } from "@/lib/compare-times";

// The records of whoever the patient is viewing, on the real API: their own, or with
// `X-Acting-For` a dependant's or a proxy's patient's (`actingHeaders`, read when each call is
// made; the cache is dropped on every switch, see `useResetRecordsOnSwitch`). Each list is read
// in one page of up to 100 and worked through in the browser: a patient has tens of visits, not
// thousands. TODO(api): no patient profile endpoint; the name and HIN come from the login.

const PAGE = { page: 1, size: 100 } as const;

const patientKeys = {
  all: ["patient"] as const,
  visits: () => [...patientKeys.all, "visits"] as const,
  appointments: () => [...patientKeys.all, "appointments"] as const,
  drugs: (filters: DrugFilters = {}) => [...patientKeys.all, "drugs", filters] as const,
  vitals: () => [...patientKeys.all, "vitals"] as const,
  checkIns: () => [...patientKeys.all, "check-ins"] as const,
  admissions: () => [...patientKeys.all, "admissions"] as const,
  visitMetrics: (own: boolean) =>
    [...patientKeys.all, "visit-metrics", own ? "own" : "viewed"] as const,
};

/** Every visit summary, newest first: diagnoses, vitals, lab tests, scans and drugs per visit. */
export const visitsQuery = () =>
  queryOptions({
    queryKey: patientKeys.visits(),
    queryFn: () =>
      request(paginated(visitSummarySchema), {
        url: "/api/records/summaries",
        params: { ...PAGE, ordering: "-created_at" },
        headers: actingHeaders(),
      }),
    select: (page) => [...page.items].sort((a, b) => compareTimes(b.at, a.at)),
  });

/** The patient's appointments, soonest first. */
export const appointmentsQuery = () =>
  queryOptions({
    queryKey: patientKeys.appointments(),
    queryFn: () =>
      request(paginated(appointmentSchema), {
        url: "/api/hospital-ops/appointments/mine",
        params: PAGE,
        headers: actingHeaders(),
      }),
    select: (page) => [...page.items].sort((a, b) => compareTimes(a.at, b.at)),
  });

/**
 * One appointment by id (`GET /api/hospital-ops/appointments/mine/{sqid}`), of whoever is being
 * viewed. A notification about someone else passes their HIN as `actingFor`.
 */
export const appointmentByIdQuery = (id: string, actingFor?: string | null) =>
  queryOptions({
    queryKey: [...patientKeys.appointments(), "one", id, actingFor ?? "viewed"] as const,
    queryFn: () =>
      request(appointmentSchema, {
        url: `/api/hospital-ops/appointments/mine/${encodeURIComponent(id)}`,
        headers: actingFor === undefined ? actingHeaders() : actingHeaders(actingFor),
      }),
    retry: false,
  });

/** The medicines list's filters (19 Dec handoff); any can be left out. */
export type DrugFilters = {
  /** A hospital's sqid. */
  facility?: string;
  status?: DrugStatus;
  /** Part of the drug's name. */
  search?: string;
};

/** The patient's drug records, newest first, filtered as asked. */
export const drugsQuery = (filters: DrugFilters = {}) =>
  queryOptions({
    queryKey: patientKeys.drugs(filters),
    queryFn: () =>
      request(paginated(drugRecordSchema), {
        url: "/api/pharmacy/patients/drug-records",
        params: {
          ...PAGE,
          facility: filters.facility || undefined,
          status: filters.status,
          search: filters.search?.trim() || undefined,
        },
        headers: actingHeaders(),
      }),
    select: (page) => [...page.items].sort((a, b) => compareTimes(b.at, a.at)),
  });

/** Every set of vital signs recorded for the patient, newest first. */
export const vitalsQuery = () =>
  queryOptions({
    queryKey: patientKeys.vitals(),
    queryFn: () =>
      request(paginated(vitalReadingSchema), {
        url: "/api/records/vital-signs/mine",
        params: PAGE,
        headers: actingHeaders(),
      }),
    select: (page) => [...page.items].sort((a, b) => compareTimes(b.at, a.at)),
  });

/**
 * The patient's check-ins at every facility, newest first, from their visit timeline. A check-in
 * has no summary of its own; a visit summary from the same day and facility is its write-up.
 */
export const checkInsQuery = () =>
  queryOptions({
    queryKey: patientKeys.checkIns(),
    queryFn: () =>
      request(paginated(timelineEntrySchema), {
        url: "/api/patients/visits",
        params: PAGE,
        headers: actingHeaders(),
      }),
    select: (page) =>
      page.items
        .flatMap((entry) => (entry.check_in ? [entry.check_in] : []))
        .sort((a, b) => compareTimes(b.at, a.at)),
  });

/** The patient's stays in hospital, newest first (`GET /api/patients/visits?type=admissions`). */
export const admissionsQuery = () =>
  queryOptions({
    queryKey: patientKeys.admissions(),
    queryFn: () =>
      request(paginated(timelineEntrySchema), {
        url: "/api/patients/visits",
        params: { ...PAGE, type: "admissions" },
        headers: actingHeaders(),
      }),
    select: (page) =>
      page.items
        .flatMap((entry) => (entry.admission ? [entry.admission] : []))
        .sort((a, b) => compareTimes(b.at, a.at)),
  });

/**
 * Visit numbers: how many, the last one, the next booking. `own` reads the signed-in patient's,
 * whoever is viewed (their name and HIN come from it).
 */
export const visitMetricsQuery = ({ own = false }: { own?: boolean } = {}) =>
  queryOptions({
    queryKey: patientKeys.visitMetrics(own),
    queryFn: () =>
      request(visitMetricsSchema, {
        url: "/api/patients/visit-metrics",
        headers: own ? undefined : actingHeaders(),
      }),
  });
