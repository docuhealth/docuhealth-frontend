import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { request } from "@/lib/api";
import { type Period, periodDates } from "@/lib/period";
import {
  appointmentPageSchema,
  type CatalogueTest,
  catalogueTestPageSchema,
  facilityInfoSchema,
  type FoundPatient,
  labFacilityProfileSchema,
  labDashboardSchema,
  type LabItemStatus,
  labItemStatuses,
  labOrderPageSchema,
  labOrderSchema,
  labProfileSchema,
  type PendingApprovals,
  type TestAppointments,
  testCategoriesSchema,
  type TestDetails,
  testDetailsPageSchema,
  type TestRecordList,
  type TestRecordParams,
  type TestTab,
  testTabLabels,
  toTestRecord,
} from "@/features/lab-scientist/api/schemas";
import { compareTimes } from "@/lib/compare-times";

// The lab dashboard on the real API (docs/api/openapi.json). Where the API has no filter or field
// yet, it's marked TODO(api); see docs/backend-gaps-v2-migration.md, section 7.

export const labKeys = {
  all: ["lab-scientist"] as const,
  profile: () => [...labKeys.all, "profile"] as const,
  overview: (period: Period) => [...labKeys.all, "overview", period] as const,
  appointments: (period: Period) => [...labKeys.all, "appointments", period] as const,
  orders: () => [...labKeys.all, "orders"] as const,
  records: (params: TestRecordParams) => [...labKeys.orders(), "records", params] as const,
  approvals: () => [...labKeys.orders(), "approvals"] as const,
  patientLookup: (hin: string) => [...labKeys.orders(), "patient-lookup", hin] as const,
  testOrder: (id: string) => [...labKeys.all, "test-order", id] as const,
  /** Every page of the catalogue, so a saved test refreshes them all. */
  catalogue: () => [...labKeys.all, "catalogue"] as const,
  cataloguePage: (params: CatalogueParams) => [...labKeys.catalogue(), params] as const,
  testCategories: () => [...labKeys.all, "test-categories"] as const,
  labDetails: () => [...labKeys.all, "lab-details"] as const,
};

export const labProfileQuery = () =>
  queryOptions({
    queryKey: labKeys.profile(),
    queryFn: () => request(labProfileSchema, { url: "/api/auth/staff/profile" }),
  });

/**
 * The overview's numbers (tests, not orders) for the tests ordered in `period`. TODO(api): the
 * dashboard has no approved-results or returning-patients figure.
 */
export const labOverviewQuery = (period: Period) =>
  queryOptions({
    queryKey: labKeys.overview(period),
    queryFn: () =>
      request(labDashboardSchema, { url: "/api/lab/dashboard", params: periodDates(period) }),
  });

/** How many days ahead each period reaches. */
const periodDays = { today: 0, week: 7, month: 31 } as const satisfies Record<Period, number>;

/**
 * The lab's appointments from now to the end of `period`, soonest first. The API wants a
 * `timeframe`, so it's today's plus (for a week or month) the upcoming ones up to then.
 */
export const testAppointmentsQuery = (period: Period) =>
  queryOptions({
    queryKey: labKeys.appointments(period),
    queryFn: async (): Promise<TestAppointments> => {
      const until = new Date();
      until.setDate(until.getDate() + periodDays[period]);
      until.setHours(23, 59, 59, 999);
      const page = (timeframe: "today" | "upcoming") =>
        request(appointmentPageSchema, {
          url: "/api/lab/appointments/staff",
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
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const items = pages
        .flatMap(({ items }) => items)
        .filter(({ at }) => new Date(at) >= today)
        .sort((a, b) => compareTimes(a.at, b.at));
      return { items };
    },
    placeholderData: keepPreviousData,
  });

/** The item statuses each tab lists orders by; an order is listed under each of its tests'. */
const tabStatuses = {
  pending: ["pending"],
  in_progress: ["sample_collected", "in_progress"],
  completed: ["result_ready", "result_accepted_by_lab_admin", "result_accepted_by_doctor"],
  rejected: ["rejected"],
  // Result Approval: tests with a result the lab's admin hasn't approved or returned yet.
  result_approval: ["result_ready"],
} as const satisfies Record<TestTab, readonly LabItemStatus[]>;

/** A page of the orders with a test at one of `statuses` (sent as a comma list, no spaces). */
const ordersPage = (
  statuses: readonly LabItemStatus[],
  params: { search?: string; oldestFirst?: boolean; page: number; size: number },
) =>
  request(labOrderPageSchema, {
    url: "/api/lab/test-orders",
    params: {
      status: statuses.join(","),
      search: params.search || undefined,
      ordering: params.oldestFirst ? "created_at" : "-created_at",
      page: params.page,
      size: params.size,
    },
  });

/** Results waiting for the lab admin's approval, newest first. */
export const pendingApprovalsQuery = () =>
  queryOptions({
    queryKey: labKeys.approvals(),
    queryFn: async (): Promise<PendingApprovals> => {
      const { results } = await ordersPage(tabStatuses.result_approval, { page: 1, size: 20 });
      return {
        items: results
          .flatMap(({ order, awaitingApproval }) =>
            awaitingApproval.map((test) => ({
              id: order.id,
              testType: test.name,
              patient: { id: order.patient.id, name: order.patient.name },
              enteredAt: test.enteredAt,
            })),
          )
          .sort((a, b) => compareTimes(b.enteredAt, a.enteredAt)),
      };
    },
  });

/** Rows per page in the table and cards per page in the grid (two rows of three). */
export const TEST_RECORDS_PAGE_SIZES = { list: 7, grid: 6 } as const;

const tabs = Object.keys(testTabLabels) as TestTab[];

/**
 * One page of a tab's orders, and every tab's count of tests. TODO(api): the orders list has no
 * date filter, so `period` isn't applied.
 */
export const testRecordListQuery = (params: TestRecordParams) =>
  queryOptions({
    queryKey: labKeys.records(params),
    queryFn: async (): Promise<TestRecordList> => {
      const [page, counts] = await Promise.all([
        ordersPage(tabStatuses[params.stage], {
          search: params.search,
          oldestFirst: params.sort === "oldest",
          page: params.page,
          size: params.pageSize,
        }),
        // How many orders each tab lists. Not `/test-orders/counts`: that counts tests, and an
        // order can hold several, so the tabs would say more than they list.
        Promise.all(
          tabs.map(async (tab) => {
            const { count } = await ordersPage(tabStatuses[tab], { page: 1, size: 1 });
            return [tab, count] as const;
          }),
        ),
      ]);
      return {
        counts: Object.fromEntries(counts) as Record<TestTab, number>,
        total: page.count,
        items: page.results.map(({ order }) => toTestRecord(order)),
      };
    },
    placeholderData: keepPreviousData,
  });

/**
 * Patients with this HIN (digits only), to book a test for. TODO(api): lab staff can't look a
 * HIN up, so this searches the lab's orders for it (the patients who already have one).
 */
export const patientLookupQuery = (hin: string) =>
  queryOptions({
    queryKey: labKeys.patientLookup(hin),
    queryFn: async (): Promise<{ items: FoundPatient[] }> => {
      const { results } = await ordersPage(labItemStatuses, { search: hin, page: 1, size: 20 });
      const found = results.find(({ order }) => order.patient.hin === hin)?.order.patient;
      return found
        ? {
            items: [
              {
                id: found.id,
                name: found.name,
                avatarUrl: found.avatarUrl,
                hin: found.hin,
                dateOfBirth: found.dateOfBirth,
                phone: null,
                email: null,
              },
            ],
          }
        : { items: [] };
    },
  });

export const testOrderQuery = (id: string) =>
  queryOptions({
    queryKey: labKeys.testOrder(id),
    queryFn: () =>
      request(labOrderSchema, { url: `/api/lab/test-orders/${encodeURIComponent(id)}` }),
  });

/** What the test catalogue shows: a category's ("" for every one) tests matching a search. */
export type CatalogueParams = { search: string; category: string; page: number; pageSize: number };

export const TEST_CATALOGUE_PAGE_SIZE = 10;

/** Pages of the lab's saved test details read at most, at 100 a page. */
const MAX_DETAIL_PAGES = 10;

/**
 * The details the lab has saved, every page of them. The list takes one test (`test=<sqid>`), but
 * a page of the catalogue (up to 100 tests in the Add dialog) would take a call per test, so it's
 * read whole. TODO(api): typed details on `GET /api/lab/lab-tests` (its `additional_details` is an
 * untyped object) would save it.
 */
async function allTestDetails() {
  const details: TestDetails[] = [];
  for (let page = 1; page <= MAX_DETAIL_PAGES; page++) {
    const { results, next } = await request(testDetailsPageSchema, {
      url: "/api/lab/lab-tests-details",
      params: { page, size: 100 },
    });
    details.push(...results);
    if (!next) break;
  }
  return details;
}

/**
 * A page of DocuHealth's test catalogue, each test with the details the lab saved for it (`null`
 * until the lab's admin sets it up).
 */
export const testCatalogueQuery = (params: CatalogueParams) =>
  queryOptions({
    queryKey: labKeys.cataloguePage(params),
    queryFn: async (): Promise<{ total: number; items: CatalogueTest[] }> => {
      const [page, details] = await Promise.all([
        request(catalogueTestPageSchema, {
          url: "/api/lab/lab-tests",
          params: {
            search: params.search || undefined,
            category: params.category || undefined,
            page: params.page,
            size: params.pageSize,
          },
        }),
        allTestDetails(),
      ]);
      const byTest = new Map(details.map((entry) => [entry.testId, entry]));
      return {
        total: page.count,
        items: page.results.map((test) => ({
          ...test,
          details: byTest.get(test.id) ?? test.details,
        })),
      };
    },
    placeholderData: keepPreviousData,
  });

/** The catalogue's categories (Haematology, Biochemistry…), for its filter and the Add dialog. */
export const testCategoriesQuery = () =>
  queryOptions({
    queryKey: labKeys.testCategories(),
    queryFn: () =>
      request(testCategoriesSchema, { url: "/api/lab/test-categories", params: { size: 100 } }),
    staleTime: Infinity,
  });

/** The lab's name, address and phone, for its admin to correct. */
export const labDetailsQuery = () =>
  queryOptions({
    queryKey: labKeys.labDetails(),
    queryFn: async () => {
      const [facility, profile] = await Promise.all([
        request(facilityInfoSchema, { url: "/api/auth/facility" }),
        request(labFacilityProfileSchema, { url: "/api/lab/profile" }),
      ]);
      return { ...facility, ...profile };
    },
  });
