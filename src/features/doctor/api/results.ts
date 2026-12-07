import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "@/lib/api";
import { personSchema } from "@/lib/clinical";
import { fullName, optionalText, text } from "@/lib/staff-profile";
import { doctorKeys } from "@/features/doctor/api/queries";
import { anyResponseSchema, labResultSchema } from "@/features/doctor/api/schemas";
import { compareTimes } from "@/lib/compare-times";

// Results the doctor reviews before they count: their lab tests (a result the lab admin has
// approved waits for them), and scan reports the radiologist has written.

export type LabReview = {
  /** The test order item's sqid, which approve and reject take. */
  id: string;
  /** The lab order it's part of. */
  orderId: string;
  test: string;
  patient: { name: string; hin: string };
  /** The test's status; `result_accepted_by_lab_admin` waits for the doctor. */
  status: string;
  collectedAt: string | null;
  /** The result's own status, once there is one: `pending` (not yet checked by the lab admin),
   * `lab_admin_approved`, `lab_admin_rejected` (sent back), `accepted` or `rejected`. */
  resultStatus: string | null;
  values: { name: string; value: string }[];
  interpretation: string | null;
};

export type ScanReview = {
  /** The pending result's sqid, which accept and reject take. */
  id: string;
  scan: string;
  patient: { name: string; hin: string };
  orderedBy: string | null;
  orderedAt: string | null;
  reportedAt: string | null;
  reporter: string | null;
  sections: { label: string; text: string }[];
};

export type ReviewPage<T> = { total: number; items: T[] };

const count = z.number().int().nonnegative();
const dateTime = z.iso.datetime({ offset: true });
const lines = z
  .union([z.string(), z.array(z.unknown())])
  .nullish()
  .transform((value) =>
    Array.isArray(value)
      ? value.filter((line): line is string => typeof line === "string" && !!line.trim()).join("\n")
      : (value ?? "").trim(),
  );

/** The result's status, which `labResultSchema` leaves out. */
const resultStatusSchema = z.object({ status: text }).nullish().catch(null);

/** `LabTestOrderItemWithPatient`: one of the doctor's tests, with its result in any state. */
const labReviewPageSchema = z.object({
  count,
  results: z.array(
    z
      .object({
        sqid: z.string(),
        order_sqid: z.string(),
        status: text,
        test_info: z.object({ name: text }),
        patient_info: z.object({ hin: z.string(), firstname: text, lastname: text }),
        specimen_collected_at: dateTime.nullish().catch(null),
        result_info: z.unknown(),
      })
      .transform((item): LabReview => ({
        id: item.sqid,
        orderId: item.order_sqid,
        test: item.test_info.name,
        patient: {
          name:
            fullName(item.patient_info.firstname, item.patient_info.lastname) ||
            item.patient_info.hin,
          hin: item.patient_info.hin,
        },
        status: item.status,
        collectedAt: item.specimen_collected_at ?? null,
        resultStatus: resultStatusSchema.parse(item.result_info)?.status ?? null,
        ...labResultSchema.parse(item.result_info),
      })),
  ),
});

/** `ScanOrderItemWithPendingResult`. */
const scanReviewPageSchema = z.object({
  count,
  results: z.array(
    z
      .object({
        scan_info: z.object({ name: text }),
        order_info: z.object({
          patient_info: z.object({ hin: z.string(), firstname: text, lastname: text }),
          ordered_by_info: personSchema,
          created_at: dateTime.nullish().catch(null),
        }),
        pending_result: z.object({
          sqid: z.string(),
          clinical_indication: optionalText,
          findings: lines,
          impression: lines,
          recommendation: lines,
          extra_comment: optionalText,
          reporter_name: optionalText,
          reporter_specialty: optionalText,
          reported_at: dateTime.nullish().catch(null),
        }),
      })
      .transform(({ scan_info, order_info, pending_result: result }): ScanReview => ({
        id: result.sqid,
        scan: scan_info.name,
        patient: {
          name: fullName(order_info.patient_info.firstname, order_info.patient_info.lastname),
          hin: order_info.patient_info.hin,
        },
        orderedBy: order_info.ordered_by_info,
        orderedAt: order_info.created_at ?? null,
        reportedAt: result.reported_at ?? null,
        reporter:
          [result.reporter_name, result.reporter_specialty].filter(Boolean).join(", ") || null,
        sections: (
          [
            ["Clinical indication", result.clinical_indication],
            ["Findings", result.findings],
            ["Impression", result.impression],
            ["Recommendation", result.recommendation],
            ["Comment", result.extra_comment],
          ] as const
        ).flatMap(([label, value]) => (value ? [{ label, text: value }] : [])),
      })),
  ),
});

export const REVIEW_PAGE_SIZE = 10;

const reviewKeys = {
  all: [...doctorKeys.all, "review"] as const,
  lab: (show: LabShow, page: number) => [...reviewKeys.all, "lab", show, page] as const,
  scans: (page: number) => [...reviewKeys.all, "scans", page] as const,
};

/** Which of the doctor's lab tests to list: those waiting for them, or every one. */
export const labShowLabels = { waiting: "Waiting for you", all: "All your lab tests" } as const;
export type LabShow = keyof typeof labShowLabels;

/**
 * The doctor's lab tests, newest first: those the lab admin has approved, waiting for the doctor,
 * or all of them with their results in whatever state.
 */
export const labReviewQuery = (show: LabShow, page: number) =>
  queryOptions({
    queryKey: reviewKeys.lab(show, page),
    queryFn: async (): Promise<ReviewPage<LabReview>> => {
      const { count: total, results } = await request(labReviewPageSchema, {
        url: "/api/lab/doctor-test-order-items",
        params: {
          status: show === "waiting" ? "result_accepted_by_lab_admin" : undefined,
          ordering: "-created_at",
          page,
          size: REVIEW_PAGE_SIZE,
        },
      });
      return { total, items: results };
    },
    placeholderData: keepPreviousData,
  });

/** Scan reports waiting for the doctor. */
export const scanReviewQuery = (page: number) =>
  queryOptions({
    queryKey: reviewKeys.scans(page),
    queryFn: async (): Promise<ReviewPage<ScanReview>> => {
      const { count: total, results } = await request(scanReviewPageSchema, {
        url: "/api/radiology/results/pending",
        params: { page, size: REVIEW_PAGE_SIZE },
      });
      return { total, items: results };
    },
    placeholderData: keepPreviousData,
  });

export type ReviewDecision = { approve: true } | { approve: false; reason: string };

/** Approve or reject a result: a lab test (`kind` "lab", by its item) or a scan report. */
export function useReviewResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      kind,
      id,
      decision,
    }: {
      kind: "lab" | "scan";
      id: string;
      decision: ReviewDecision;
    }) => {
      const sqid = encodeURIComponent(id);
      const url =
        kind === "lab"
          ? `/api/lab/test-orders/items/${sqid}/result/${decision.approve ? "approve" : "reject"}-by-doctor`
          : `/api/radiology/results/${sqid}/${decision.approve ? "accept" : "reject"}`;
      return request(anyResponseSchema, {
        method: "PATCH",
        url,
        data: decision.approve ? {} : { rejection_reason: decision.reason },
      });
    },
    // The review lists and the patient's lab results both change.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: doctorKeys.all }),
  });
}

/** A scan report on one of the patient's completed scans. */
export type PatientScan = {
  /** The report's sqid, which accept and reject take while it waits for the doctor. */
  id: string;
  scan: string;
  orderedBy: string | null;
  orderedAt: string | null;
  reportedAt: string | null;
  reporter: string | null;
  /** The doctor's review: `pending`, `approved` or `rejected`. */
  status: string;
  sections: { label: string; text: string }[];
  files: { name: string; url: string }[];
};

/** An attachment's URL, whether the API sends it bare or as `{url}`/`{file}`. */
function attachmentUrl(attachment: unknown): string | null {
  if (typeof attachment === "string") return attachment;
  if (attachment && typeof attachment === "object") {
    const record = attachment as Record<string, unknown>;
    const url = record.url ?? record.file ?? record.file_url;
    return typeof url === "string" ? url : null;
  }
  return null;
}

const scanReport = z.object({
  sqid: z.string(),
  clinical_indication: optionalText,
  findings: lines,
  impression: lines,
  recommendation: lines,
  extra_comment: optionalText,
  reporter_name: optionalText,
  reporter_specialty: optionalText,
  reported_at: dateTime.nullish().catch(null),
  status: z.string(),
  created_at: dateTime,
  attachments: z.array(z.unknown()).nullish(),
});

/** `ScanOrderItemRead`, completed: its latest report. */
const patientScanPageSchema = z.object({
  results: z.array(
    z
      .object({
        scan_info: z.object({ name: text }),
        order_info: z.object({
          ordered_by_info: personSchema,
          created_at: dateTime.nullish().catch(null),
        }),
        results: z.array(scanReport).nullish(),
      })
      .transform(({ scan_info, order_info, results }) => {
        const report = [...(results ?? [])].sort((a, b) =>
          compareTimes(b.created_at, a.created_at),
        )[0];
        if (!report) return null;
        const scan: PatientScan = {
          id: report.sqid,
          scan: scan_info.name,
          orderedBy: order_info.ordered_by_info,
          orderedAt: order_info.created_at ?? null,
          reportedAt: report.reported_at ?? report.created_at,
          reporter:
            [report.reporter_name, report.reporter_specialty].filter(Boolean).join(", ") || null,
          status: report.status,
          sections: (
            [
              ["Clinical indication", report.clinical_indication],
              ["Findings", report.findings],
              ["Impression", report.impression],
              ["Recommendation", report.recommendation],
              ["Comment", report.extra_comment],
            ] as const
          ).flatMap(([label, value]) => (value ? [{ label, text: value }] : [])),
          files: (report.attachments ?? []).flatMap((attachment, index) => {
            const url = attachmentUrl(attachment);
            if (!url) return [];
            const name = decodeURIComponent(url.split("/").pop() || "");
            return [{ name: name || `Attachment ${index + 1}`, url }];
          }),
        };
        return scan;
      }),
  ),
});

/** The patient's scan reports at this hospital (the latest 100 scans), newest first. */
export const patientScansQuery = (hin: string) =>
  queryOptions({
    queryKey: [...doctorKeys.all, "patient-scans", hin] as const,
    queryFn: async (): Promise<PatientScan[]> => {
      const { results } = await request(patientScanPageSchema, {
        url: "/api/radiology/orders/items",
        params: { status: "completed", patient: hin, ordering: "-created_at", size: 100 },
      });
      return results
        .filter((scan): scan is PatientScan => scan !== null)
        .sort((a, b) => compareTimes(b.reportedAt ?? "", a.reportedAt ?? ""));
    },
  });
