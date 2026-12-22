import { FRESH_LINKS } from "@/lib/private-files";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { request } from "@/lib/api";
import { type Period, periodDates } from "@/lib/period";
import {
  appointmentPageSchema,
  countOnlySchema,
  type RadiologyOverview,
  type RecentUploads,
  radiologistProfileSchema,
  recentRadiologyPatientPageSchema,
  scanCountsSchema,
  type ScanOrder,
  scanOrderItemSchema,
  type ScanRecordList,
  type ScanRecordParams,
  type ScanSchedule,
  type ScanStage,
  scanOrderItemPageSchema,
  statusOfStage,
  toScanRecord,
  type FoundPatient,
  uploadStatusOfResult,
} from "@/features/radiologist/api/schemas";
import { compareTimes } from "@/lib/compare-times";

// The radiologist's dashboard on the real API (docs/api/openapi.json). Where the API has no
// filter or field yet, it's marked TODO(api); see docs/backend-gaps-v2-migration.md, section 7.

export const radiologistKeys = {
  all: ["radiologist"] as const,
  profile: () => [...radiologistKeys.all, "profile"] as const,
  overview: (period: Period) => [...radiologistKeys.all, "overview", period] as const,
  schedule: (period: Period) => [...radiologistKeys.all, "schedule", period] as const,
  uploads: (period: Period) => [...radiologistKeys.all, "uploads", period] as const,
  scanRecords: (params: ScanRecordParams) =>
    [...radiologistKeys.all, "scan-records", params] as const,
  scanOrder: (id: string) => [...radiologistKeys.all, "scan-order", id] as const,
  patientLookup: (hin: string) => [...radiologistKeys.all, "patient-lookup", hin] as const,
};

const ITEMS_URL = "/api/radiology/orders/items";
const stages = Object.keys(statusOfStage) as ScanStage[];

export const radiologistProfileQuery = () =>
  queryOptions({
    queryKey: radiologistKeys.profile(),
    queryFn: () => request(radiologistProfileSchema, { url: "/api/auth/staff/profile" }),
  });

type TabCounts = Record<ScanStage, number>;

/** Every tab's count, in one call (the in-progress tab's scans with their images in included). */
const countAll = (): Promise<TabCounts> =>
  request(scanCountsSchema, { url: `${ITEMS_URL}/counts` });

/**
 * Every tab's count of the scans ordered in `period`. TODO(api): the counts route has no date
 * filter, so each tab's list is counted for the period's days instead.
 */
async function countIn(period: Period): Promise<TabCounts> {
  const counts = await Promise.all(
    stages.map((stage) =>
      request(countOnlySchema, {
        url: ITEMS_URL,
        params: { status: statusOfStage[stage], ...periodDates(period), page: 1, size: 1 },
      }),
    ),
  );
  return Object.fromEntries(stages.map((stage, index) => [stage, counts[index] ?? 0])) as TabCounts;
}

/** The overview's numbers: the scans ordered in `period`, by where they stand now. */
export const radiologyOverviewQuery = (period: Period) =>
  queryOptions({
    queryKey: radiologistKeys.overview(period),
    queryFn: async (): Promise<RadiologyOverview> => {
      const counts = await countIn(period);
      return {
        imagingRequests: counts.pending + counts.in_progress + counts.completed + counts.rejected,
        pendingOrders: counts.pending,
        completedScans: counts.completed,
        scansInProgress: counts.in_progress,
      };
    },
  });

/** How many days ahead each period reaches. */
const periodDays = { today: 0, week: 7, month: 31 } as const satisfies Record<Period, number>;

// The cards keep showing what they had until the next period's rows arrive.

/**
 * The radiologist's appointments from now to the end of `period`, soonest first. The API wants a
 * `timeframe`, so it's today's plus (for a week or month) the upcoming ones up to then.
 */
export const scanScheduleQuery = (period: Period) =>
  queryOptions({
    queryKey: radiologistKeys.schedule(period),
    queryFn: async (): Promise<ScanSchedule> => {
      const until = new Date();
      until.setDate(until.getDate() + periodDays[period]);
      until.setHours(23, 59, 59, 999);
      const page = (timeframe: "today" | "upcoming") =>
        request(appointmentPageSchema, {
          url: "/api/radiology/appointments/staff",
          params: {
            timeframe,
            page: 1,
            size: 20,
            ...(timeframe === "upcoming" && { scheduled_time_lte: until.toISOString() }),
          },
        });
      const pages = await Promise.all(
        period === "today" ? [page("today")] : [page("today"), page("upcoming")],
      );
      const items = pages
        .flatMap(({ items }) => items)
        .filter(({ at }) => new Date(at) >= startOfToday());
      return { items: items.sort((a, b) => compareTimes(a.at, b.at)) };
    },
    placeholderData: keepPreviousData,
  });

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

/** How far back each period reaches, for the uploads card. */
const periodBack = { today: 1, week: 7, month: 31 } as const satisfies Record<Period, number>;

/**
 * The latest scans with a report, for their scan type and its review. One a doctor ordered is
 * still in progress until they approve its report.
 */
async function latestReported() {
  const { results } = await request(scanOrderItemPageSchema, {
    url: ITEMS_URL,
    params: { status: "completed,in_progress", page: 1, size: 100 },
  });
  return results.flatMap(({ reportedUploadAt: uploadedAt, ...item }) =>
    uploadedAt ? [{ ...item, uploadedAt }] : [],
  );
}

const uploadStatusOf = (item: { resultStatus: string | null }) =>
  uploadStatusOfResult[item.resultStatus ?? ""] ?? "processing";

/**
 * Reports uploaded in `period`, newest first, with their review status. "Today" is the patients
 * whose result went up in the last 24 hours, each with their latest report's scan and status
 * (found among the latest reported scans). TODO(api): the items filter and sort by when the scan
 * was ordered, not when its report went up, so for a week or month it reads the latest reported
 * scans and keeps those uploaded in the period.
 */
export const recentUploadsQuery = (period: Period) =>
  queryOptions({
    queryKey: radiologistKeys.uploads(period),
    queryFn: async (): Promise<RecentUploads> => {
      if (period === "today") {
        const [patients, reported] = await Promise.all([
          request(recentRadiologyPatientPageSchema, {
            url: "/api/radiology/patients/recents",
            params: { page: 1, size: 50 },
          }),
          latestReported(),
        ]);
        return {
          items: patients.map((patient) => {
            const latest = reported
              .filter((item) => item.patient.hin === patient.hin)
              .sort((a, b) => compareTimes(b.uploadedAt, a.uploadedAt))[0];
            return {
              id: latest?.id ?? `patient-${patient.hin}`,
              uploadedAt: patient.scannedAt,
              patient: { id: patient.hin, name: patient.name },
              scanType: latest?.scanType ?? "Scan result",
              status: latest ? uploadStatusOf(latest) : null,
            };
          }),
        };
      }
      const since = Date.now() - periodBack[period] * 24 * 60 * 60_000;
      const items = (await latestReported()).flatMap((item) =>
        new Date(item.uploadedAt).getTime() >= since
          ? [
              {
                id: item.id,
                uploadedAt: item.uploadedAt,
                patient: { id: item.patient.id, name: item.patient.name },
                scanType: item.scanType,
                status: uploadStatusOf(item),
              },
            ]
          : [],
      );
      return { items: items.sort((a, b) => compareTimes(b.uploadedAt, a.uploadedAt)) };
    },
    placeholderData: keepPreviousData,
  });

/** Rows per page in the table and cards per page in the grid (two rows of three). */
export const SCAN_RECORDS_PAGE_SIZES = { list: 8, grid: 6 } as const;
/** The Scan Orders page fits one row fewer in its table. */
export const SCAN_ORDERS_PAGE_SIZES = { list: 7, grid: 6 } as const;

/**
 * One page of a tab's scan orders (those ordered in `params.period`, when it's given), and every
 * tab's count over the same days.
 */
export const scanRecordListQuery = (params: ScanRecordParams) =>
  queryOptions({
    queryKey: radiologistKeys.scanRecords(params),
    queryFn: async (): Promise<ScanRecordList> => {
      const [page, counts] = await Promise.all([
        request(scanOrderItemPageSchema, {
          url: ITEMS_URL,
          params: {
            status: statusOfStage[params.stage],
            search: params.search || undefined,
            ...(params.period && periodDates(params.period)),
            ordering: params.sort === "oldest" ? "created_at" : "-created_at",
            page: params.page,
            size: params.pageSize,
          },
        }),
        params.period ? countIn(params.period) : countAll(),
      ]);
      return { counts, total: page.count, items: page.results.map(toScanRecord) };
    },
    placeholderData: keepPreviousData,
  });

/**
 * Patients with this HIN (digits only), to book a scan appointment for. TODO(api): radiologists
 * can't look a HIN up, so this finds the patient on their scan orders here (`patient=<HIN>`).
 */
export const patientLookupQuery = (hin: string) =>
  queryOptions({
    queryKey: radiologistKeys.patientLookup(hin),
    queryFn: async (): Promise<{ items: FoundPatient[] }> => {
      const { results } = await request(scanOrderItemPageSchema, {
        url: ITEMS_URL,
        params: {
          status: stages.map((stage) => statusOfStage[stage]).join(","),
          patient: hin,
          size: 1,
        },
      });
      const found = results[0]?.patient;
      if (!found) return { items: [] };
      const { sex: _sex, hmo: _hmo, ...patient } = found;
      return { items: [{ ...patient, phone: null, email: null }] };
    },
  });

/** One scan order (a 404 for one the radiologist can't see). */
export const scanOrderQuery = (id: string) =>
  queryOptions({
    queryKey: radiologistKeys.scanOrder(id),
    ...FRESH_LINKS,
    queryFn: (): Promise<ScanOrder> =>
      request(scanOrderItemSchema, { url: `${ITEMS_URL}/${encodeURIComponent(id)}` }),
  });
