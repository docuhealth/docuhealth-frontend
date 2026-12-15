import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { paginated, request } from "@/lib/api";
import {
  appointmentSchema,
  drugRecordSchema,
  timelineEntrySchema,
  visitMetricsSchema,
  visitSummarySchema,
  vitalReadingSchema,
} from "@/features/patient/api/schemas";
import { compareTimes } from "@/lib/compare-times";

// The patient's own records on the real API. Each list is read in one page of up to 100 and
// worked through in the browser: a patient has tens of visits, not thousands.
// TODO(api): no patient profile endpoint; the name and HIN come from the login.

const PAGE = { page: 1, size: 100 } as const;

const patientKeys = {
  all: ["patient"] as const,
  visits: (hin: string) => [...patientKeys.all, "visits", hin] as const,
  appointments: () => [...patientKeys.all, "appointments"] as const,
  drugs: () => [...patientKeys.all, "drugs"] as const,
  vitals: () => [...patientKeys.all, "vitals"] as const,
  checkIns: () => [...patientKeys.all, "check-ins"] as const,
  visitMetrics: () => [...patientKeys.all, "visit-metrics"] as const,
};

/** Every visit summary, newest first: diagnoses, vitals, lab tests, scans and drugs per visit. */
export const visitsQuery = (hin: string) =>
  queryOptions({
    queryKey: patientKeys.visits(hin),
    queryFn: () =>
      request(paginated(visitSummarySchema), {
        url: `/api/records/summaries/${encodeURIComponent(hin)}`,
        params: { ...PAGE, ordering: "-created_at" },
      }),
    select: (page) => [...page.items].sort((a, b) => compareTimes(b.at, a.at)),
    enabled: !!hin,
  });

/** The patient's appointments, soonest first. */
export const appointmentsQuery = () =>
  queryOptions({
    queryKey: patientKeys.appointments(),
    queryFn: () =>
      request(paginated(appointmentSchema), {
        url: "/api/hospital-ops/appointments/mine",
        params: PAGE,
      }),
    select: (page) => [...page.items].sort((a, b) => compareTimes(a.at, b.at)),
  });

/**
 * One appointment by id (`GET /api/hospital-ops/appointments/mine/{sqid}`): the patient's own, or
 * a dependant's they're the guardian of, which the list above leaves out (backend known gap 73).
 * The read names the hospital `facility_info` where the list says `hospital_info`.
 */
export const appointmentByIdQuery = (id: string) =>
  queryOptions({
    queryKey: [...patientKeys.appointments(), "one", id] as const,
    queryFn: () =>
      request(
        z.preprocess(
          (body) =>
            body && typeof body === "object" && "facility_info" in body
              ? { ...body, hospital_info: body.facility_info }
              : body,
          appointmentSchema,
        ),
        { url: `/api/hospital-ops/appointments/mine/${encodeURIComponent(id)}` },
      ),
    retry: false,
  });

/** The patient's drug records, newest first. */
export const drugsQuery = () =>
  queryOptions({
    queryKey: patientKeys.drugs(),
    queryFn: () =>
      request(paginated(drugRecordSchema), {
        url: "/api/pharmacy/patients/drug-records",
        params: PAGE,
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
      }),
    select: (page) =>
      page.items
        .flatMap((entry) => (entry.check_in ? [entry.check_in] : []))
        .sort((a, b) => compareTimes(b.at, a.at)),
  });

/** The patient's visit numbers: how many, the last one, the next booking. */
export const visitMetricsQuery = () =>
  queryOptions({
    queryKey: patientKeys.visitMetrics(),
    queryFn: () => request(visitMetricsSchema, { url: "/api/patients/visit-metrics" }),
  });
