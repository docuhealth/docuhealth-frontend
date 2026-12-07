import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { request } from "@/lib/api";
import {
  countOnlySchema,
  type DispensedTrend,
  dispensedTrendSchema,
  orderCountsSchema,
  type PharmacyOverview,
  pharmacyProfileSchema,
  type PrescriptionList,
  prescriptionPageSchema,
  prescriptionSchema,
  type RecentPatientList,
  recentPatientPageSchema,
  type TrendPeriod,
} from "@/features/pharmacy/api/schemas";
import { compareTimes } from "@/lib/compare-times";

// The pharmacy on the real API (docs/api/openapi.json). Where the API has no endpoint, filter or
// field yet, it's marked TODO(api); see docs/backend-gaps-v2-migration.md.

/** The Prescriptions page's tabs; the API calls settled ones "dispensed". */
export type PrescriptionTab = "pending" | "settled";
export type PrescriptionSort = "latest" | "oldest";

export const pharmacyKeys = {
  all: ["pharmacy"] as const,
  profile: () => [...pharmacyKeys.all, "profile"] as const,
  overview: () => [...pharmacyKeys.all, "overview"] as const,
  trend: (period: TrendPeriod) => [...pharmacyKeys.all, "trend", period] as const,
  recentPatients: (days: number, page: number) =>
    [...pharmacyKeys.all, "recent-patients", days, page] as const,
  prescriptions: (tab: PrescriptionTab, sort: PrescriptionSort, page: number) =>
    [...pharmacyKeys.all, "prescriptions", tab, sort, page] as const,
  prescription: (id: string) => [...pharmacyKeys.all, "prescription", id] as const,
};

const ORDERS_URL = "/api/pharmacy/orders";
const RECENT_URL = "/api/pharmacy/patients/recent";

/**
 * The API's `status` for each tab: an order is pending while any drug is, and "dispensed" once
 * none is (partly dispensed and all-unavailable orders included).
 */
const statusOfTab = { pending: "pending", settled: "dispensed" } as const;

/** How many orders each tab lists. */
const tabCounts = async () => {
  const counts = await request(orderCountsSchema, { url: `${ORDERS_URL}/counts` });
  return { pending: counts.pending, settled: counts.dispensed };
};

export const pharmacyProfileQuery = () =>
  queryOptions({
    queryKey: pharmacyKeys.profile(),
    queryFn: () => request(pharmacyProfileSchema, { url: "/api/auth/staff/profile" }),
  });

/** The overview's numbers. TODO(api): no pharmacy dashboard endpoint for the rest. */
export const pharmacyOverviewQuery = () =>
  queryOptions({
    queryKey: pharmacyKeys.overview(),
    queryFn: async (): Promise<PharmacyOverview> => {
      const [counts, recentPatients] = await Promise.all([
        tabCounts(),
        request(countOnlySchema, { url: RECENT_URL, params: { days: 7, size: 1 } }),
      ]);
      return { ...counts, recentPatients };
    },
  });

/** Drugs dispensed per day, week, month or year, oldest first. */
export const dispensedTrendQuery = (period: TrendPeriod) =>
  queryOptions({
    queryKey: pharmacyKeys.trend(period),
    queryFn: async (): Promise<DispensedTrend> =>
      (
        await request(dispensedTrendSchema, {
          url: "/api/pharmacy/orders/trend",
          params: { period },
        })
      )
        .slice()
        .sort((a, b) => compareTimes(a.date, b.date)),
    placeholderData: keepPreviousData,
  });

export const RECENT_PATIENTS_PAGE_SIZE = 8;

/** Patients given drugs in the last `days`, most recent first. */
export const recentPatientsQuery = (days: number, page: number) =>
  queryOptions({
    queryKey: pharmacyKeys.recentPatients(days, page),
    queryFn: async (): Promise<RecentPatientList> => {
      const { count, results } = await request(recentPatientPageSchema, {
        url: RECENT_URL,
        params: { days, page, size: RECENT_PATIENTS_PAGE_SIZE },
      });
      return {
        total: count,
        items: results.sort((a, b) => compareTimes(b.lastDispensedAt, a.lastDispensedAt)),
      };
    },
    placeholderData: keepPreviousData,
  });

export const PRESCRIPTIONS_PAGE_SIZE = 10;

/**
 * A page of one tab's prescriptions, and both tabs' counts. The API's `search` (patient name or
 * HIN) isn't used: the design has no search box here.
 */
export const prescriptionListQuery = (tab: PrescriptionTab, sort: PrescriptionSort, page: number) =>
  queryOptions({
    queryKey: pharmacyKeys.prescriptions(tab, sort, page),
    queryFn: async (): Promise<PrescriptionList> => {
      const [list, counts] = await Promise.all([
        request(prescriptionPageSchema, {
          url: ORDERS_URL,
          params: {
            status: statusOfTab[tab],
            ordering: sort === "latest" ? "-created_at" : "created_at",
            page,
            size: PRESCRIPTIONS_PAGE_SIZE,
          },
        }),
        tabCounts(),
      ]);
      return { total: list.count, counts, items: list.results };
    },
    placeholderData: keepPreviousData,
  });

export const prescriptionQuery = (id: string) =>
  queryOptions({
    queryKey: pharmacyKeys.prescription(id),
    queryFn: () => request(prescriptionSchema, { url: `${ORDERS_URL}/${encodeURIComponent(id)}` }),
  });
