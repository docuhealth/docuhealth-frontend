import { useMutation, useQueryClient } from "@tanstack/react-query";
import { labKeys, labProfileQuery } from "@/features/lab-scientist/api/queries";
import {
  anyResponseSchema,
  type LabTest,
  type TestOrder,
} from "@/features/lab-scientist/api/schemas";
import {
  type BookTestValues,
  type LabDetailsValues,
  type RejectOrderValues,
  type SampleCollectionValues,
  type TestDetailsValues,
  turnaroundText,
  type UploadResultValues,
} from "@/features/lab-scientist/lib/schemas";
import { testsToUpload, valueKey } from "@/features/lab-scientist/lib/stage";
import { request } from "@/lib/api";

// The API acts on each test of an order (its items), so every order-level action here sends one
// request per test it applies to. TODO(api): order-level actions would save the round trips.

const itemUrl = (order: TestOrder, itemId: string) =>
  `/api/lab/test-orders/${encodeURIComponent(order.id)}/items/${encodeURIComponent(itemId)}`;

/** The order's tests that are at `status` (all of them when it's left out), rejected ones aside. */
const itemsAt = (order: TestOrder, status?: string) =>
  order.items.filter((item) => (status ? item.status === status : item.status !== "rejected"));

/**
 * Refetch the order and the lists and counts it may have moved between. Run after a failure too:
 * with a request per test, some may have gone through, and those can't be sent again.
 */
function useOrderChanged(orderId: string) {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: labKeys.testOrder(orderId) });
    return queryClient.invalidateQueries({ queryKey: labKeys.all });
  };
}

/** Accept a pending order: each of its pending tests moves on, its sample still to be logged. */
export function useAcceptTestOrder(order: TestOrder) {
  return useMutation({
    mutationFn: () =>
      Promise.all(
        itemsAt(order, "pending").map((item) =>
          request(anyResponseSchema, { method: "PATCH", url: `${itemUrl(order, item.id)}/accept` }),
        ),
      ),
    onSettled: useOrderChanged(order.id),
  });
}

/** Turn a pending order down, telling the requesting doctor why. */
export function useRejectTestOrder(order: TestOrder) {
  return useMutation({
    mutationFn: ({ reason }: RejectOrderValues) =>
      Promise.all(
        itemsAt(order, "pending").map((item) =>
          request(anyResponseSchema, {
            method: "PATCH",
            url: `${itemUrl(order, item.id)}/reject`,
            data: { rejection_reason: reason },
          }),
        ),
      ),
    onSettled: useOrderChanged(order.id),
  });
}

/**
 * Log when the sample was taken, for the order's tests still waiting for it. The API takes this
 * only while a test is `in_progress`: once its sample is logged (`sample_collected`) it refuses
 * ("Specimen can only be collected for items in progress"), so those are left alone.
 */
function logCollection(order: TestOrder, collectedAt: string) {
  return Promise.all(
    itemsAt(order, "in_progress").map((item) =>
      request(anyResponseSchema, {
        method: "PATCH",
        url: `${itemUrl(order, item.id)}/specimen-collection-time`,
        data: { specimen_collected_at: collectedAt },
      }),
    ),
  );
}

/** Log when the order's sample was taken, for each of its tests still waiting for it. */
export function useLogSampleCollection(order: TestOrder) {
  return useMutation({
    mutationFn: ({ date, time }: SampleCollectionValues) =>
      logCollection(order, new Date(`${date}T${time}`).toISOString()),
    onSettled: useOrderChanged(order.id),
  });
}

/**
 * Upload results for the order's tests that need one: the collection time (for tests that don't
 * have it yet), then each test's values (sent against its parameters, as text) with the interpretation and clinical correlation. Each result then waits
 * for the lab admin's approval before the doctor sees it. `tests` are the values' tests, in the
 * same order; any that got its result since (in an attempt that half failed) is left out.
 */
export function useUploadTestResult(order: TestOrder) {
  return useMutation({
    mutationFn: async ({
      tests,
      values: { values, interpretation, clinicalCorrelation, date, time },
    }: {
      tests: LabTest[];
      values: UploadResultValues;
    }) => {
      const open = new Set(testsToUpload(order).map(valueKey));
      await logCollection(order, new Date(`${date}T${time}`).toISOString());
      const byItem = new Map<string, { parameter: string; value: string }[]>();
      tests.forEach((test, index) => {
        if (!open.has(valueKey(test))) return;
        const entries = byItem.get(test.itemId) ?? [];
        entries.push({ parameter: test.id, value: String(values[index] ?? "").trim() });
        byItem.set(test.itemId, entries);
      });
      return Promise.all(
        [...byItem].map(([itemId, parameters]) =>
          request(anyResponseSchema, {
            method: "POST",
            url: `${itemUrl(order, itemId)}/result/submit`,
            data: {
              item: itemId,
              parameters,
              interpretation,
              clinical_correlation: clinicalCorrelation,
            },
          }),
        ),
      );
    },
    onSettled: useOrderChanged(order.id),
  });
}

/**
 * Book a patient in for a test with the signed-in lab scientist, at their lab
 * (`POST /api/lab/appointments/book`: the lab is the facility). Refreshes every lab query, since
 * it adds to the upcoming appointments.
 */
export function useBookTestAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      patientId,
      values: { date, time, note },
    }: {
      /** The patient's HIN. */
      patientId: string;
      values: BookTestValues;
    }) => {
      const profile = await queryClient.ensureQueryData(labProfileQuery());
      return request(anyResponseSchema, {
        method: "POST",
        url: "/api/lab/appointments/book",
        data: {
          patient: patientId,
          staff: profile.user.id,
          type: "lab_test",
          note: note || null,
          scheduled_time: new Date(`${date}T${time}`).toISOString(),
        },
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: labKeys.all }),
  });
}

/** Where a result's lab admin review is sent: the API addresses tests (items) directly here. */
const reviewUrl = (itemId: string, verdict: "approve" | "reject") =>
  `/api/lab/test-orders/items/${encodeURIComponent(itemId)}/result/${verdict}-by-lab-admin`;

/** The lab admin approves every result of the order that's waiting for them. */
export function useApproveResults(order: TestOrder) {
  return useMutation({
    mutationFn: () =>
      Promise.all(
        itemsAt(order, "result_ready").map((item) =>
          request(anyResponseSchema, { method: "PATCH", url: reviewUrl(item.id, "approve") }),
        ),
      ),
    onSettled: useOrderChanged(order.id),
  });
}

/**
 * The lab admin sends the waiting results back, saying why; the lab scientist sees the reason,
 * and those tests go back to in progress for a new sample and result.
 */
export function useReturnResults(order: TestOrder) {
  return useMutation({
    mutationFn: ({ reason }: RejectOrderValues) =>
      Promise.all(
        itemsAt(order, "result_ready").map((item) =>
          request(anyResponseSchema, {
            method: "PATCH",
            url: reviewUrl(item.id, "reject"),
            data: { rejection_reason: reason },
          }),
        ),
      ),
    onSettled: useOrderChanged(order.id),
  });
}

/**
 * Record in the lab's audit trail that the order's results were downloaded or printed (the API
 * has one event for both), one entry per result. Fire and forget: a failed entry is only
 * reported to the console, never in the way of the download.
 */
export function useLogResultDownload() {
  return useMutation({
    mutationFn: async (resultIds: string[]) => {
      const outcomes = await Promise.allSettled(
        resultIds.map((id) =>
          request(anyResponseSchema, {
            method: "POST",
            url: `/api/lab/audit-logs/${encodeURIComponent(id)}/downloads`,
          }),
        ),
      );
      const failed = outcomes.find((outcome) => outcome.status === "rejected");
      if (failed) throw failed.reason;
    },
    onError: (error) => console.warn("Couldn’t log the results download", error),
  });
}

/**
 * The lab's admin saves how the lab reports a test: created the first time (`detailsId` null),
 * changed after that. Reference ranges sent replace the saved ones. Refreshes the catalogue.
 */
export function useSaveTestDetails() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      detailsId,
      values,
    }: {
      detailsId: string | null;
      values: TestDetailsValues;
    }) => {
      const data = {
        result_format: values.resultFormat,
        unit: values.unit,
        critical_low: Number(values.criticalLow),
        critical_high: Number(values.criticalHigh),
        turnaround_time: turnaroundText(values.turnaround, values.turnaroundUnit),
        references: values.references.map((range) => ({
          age: range.age,
          gender: range.gender,
          pregnancy_status: range.pregnancy,
          min_ref_range: Number(range.min),
          max_ref_range: Number(range.max),
        })),
      };
      return detailsId
        ? request(anyResponseSchema, {
            method: "PATCH",
            url: `/api/lab/lab-tests-details/${encodeURIComponent(detailsId)}`,
            data,
          })
        : request(anyResponseSchema, {
            method: "POST",
            url: "/api/lab/lab-tests-details/create",
            data: { test_sqid: values.testId, ...data },
          });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: labKeys.catalogue() }),
  });
}

/**
 * The lab's admin corrects the lab's name, address, phone and email (left as it is when blank). `PATCH /api/auth/facility/branding`
 * is where the API keeps a facility's details for its admin (the lab is a facility of its own);
 * it takes the address in parts, unlike the older `/api/lab/update-profile`. Form-encoded, as
 * the endpoint takes no JSON.
 */
export function useUpdateLabDetails() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (values: LabDetailsValues) =>
      request(anyResponseSchema, {
        method: "PATCH",
        url: "/api/auth/facility/branding",
        data: new URLSearchParams(
          Object.entries(values).filter(([field, value]) => field !== "email" || value),
        ),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: labKeys.labDetails() });
      return queryClient.invalidateQueries({ queryKey: labKeys.profile() });
    },
  });
}
