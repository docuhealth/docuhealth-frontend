import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "@/lib/api";
import { FRESH_LINKS, type PrivateFile, privateFiles } from "@/lib/private-files";
import { personSchema } from "@/lib/clinical";
import { fullName, optionalText, text } from "@/lib/staff-profile";
import { doctorKeys } from "@/features/doctor/api/queries";
import { anyResponseSchema, labResultSchema } from "@/features/doctor/api/schemas";
import { compareTimes } from "@/lib/compare-times";
import { currentReport } from "@/lib/scan-report";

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
  /** Why the lab turned it down, or its result was sent back. */
  rejectionReason: string | null;
  values: { name: string; value: string }[];
  interpretation: string | null;
};

export type ScanReview = {
  /** A waiting report's sqid, which accept and reject take; the ordered scan's, when listing all. */
  id: string;
  /** The scan's status; `completed` once a doctor approved a report on it. */
  status: string;
  /** Its report's status, once there is one: `pending`, `approved` or `rejected`. */
  reportStatus: string | null;
  /** Why radiology turned the scan down. */
  rejectionReason: string | null;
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
        rejection_reason: optionalText,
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
        rejectionReason: item.rejection_reason,
        ...labResultSchema.parse(item.result_info),
      })),
  ),
});

const reportText = {
  clinical_indication: optionalText,
  findings: lines,
  impression: lines,
  recommendation: lines,
  extra_comment: optionalText,
  reporter_name: optionalText,
  reporter_specialty: optionalText,
  reported_at: dateTime.nullish().catch(null),
};

type ReportText = z.output<z.ZodObject<typeof reportText>>;

const reporterOf = (report: ReportText) =>
  [report.reporter_name, report.reporter_specialty].filter(Boolean).join(", ") || null;

/** What a report says, leaving out what it doesn't. */
const sectionsOf = (report: ReportText) =>
  (
    [
      ["Clinical indication", report.clinical_indication],
      ["Findings", report.findings],
      ["Impression", report.impression],
      ["Recommendation", report.recommendation],
      ["Comment", report.extra_comment],
    ] as const
  ).flatMap(([label, value]) => (value ? [{ label, text: value }] : []));

/** What the lists of scans share: which scan, for whom, and who asked for it. */
const orderedScan = {
  status: text,
  scan_info: z.object({ name: text }),
  order_info: z.object({
    patient_info: z.object({ hin: z.string(), firstname: text, lastname: text }),
    ordered_by_info: personSchema,
    created_at: dateTime.nullish().catch(null),
  }),
};

const toOrderedScan = ({
  status,
  scan_info,
  order_info,
}: z.output<z.ZodObject<typeof orderedScan>>) => ({
  status,
  scan: scan_info.name,
  patient: {
    name: fullName(order_info.patient_info.firstname, order_info.patient_info.lastname),
    hin: order_info.patient_info.hin,
  },
  orderedBy: order_info.ordered_by_info,
  orderedAt: order_info.created_at ?? null,
});

/** `ScanOrderItemWithPendingResult`. */
const scanReviewPageSchema = z.object({
  count,
  results: z.array(
    z
      .object({ ...orderedScan, pending_result: z.object({ sqid: z.string(), ...reportText }) })
      .transform(({ pending_result: report, ...item }): ScanReview => ({
        ...toOrderedScan(item),
        id: report.sqid,
        reportStatus: "pending",
        rejectionReason: null,
        reportedAt: report.reported_at ?? null,
        reporter: reporterOf(report),
        sections: sectionsOf(report),
      })),
  ),
});

/** `ScanResultRead`: a report uploaded for a scan. */
const scanReport = z.object({
  sqid: z.string(),
  ...reportText,
  status: z.string(),
  created_at: dateTime,
  attachments: z.unknown(),
});

/** `ScanOrderItemRead`: an ordered scan at any stage, with the report that counts, if any. */
const allScansPageSchema = z.object({
  count,
  results: z.array(
    z
      .object({
        ...orderedScan,
        sqid: z.string(),
        rejection_reason: optionalText,
        results: z.array(scanReport).nullish(),
      })
      .transform(({ sqid, rejection_reason, results, ...item }): ScanReview => {
        const report = currentReport(results ?? []);
        return {
          ...toOrderedScan(item),
          id: sqid,
          reportStatus: report?.status ?? null,
          rejectionReason: item.status === "rejected" ? rejection_reason : null,
          reportedAt: report ? (report.reported_at ?? report.created_at) : null,
          reporter: report ? reporterOf(report) : null,
          sections: report ? sectionsOf(report) : [],
        };
      }),
  ),
});

export const REVIEW_PAGE_SIZE = 10;

const reviewKeys = {
  all: [...doctorKeys.all, "review"] as const,
  lab: (show: LabShow, page: number) => [...reviewKeys.all, "lab", show, page] as const,
  scans: (show: ScanShow, page: number) => [...reviewKeys.all, "scans", show, page] as const,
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

/**
 * Which scans to list: the reports waiting for the doctor, or every scan ordered in the hospital.
 * TODO(api): no list of the doctor's own scans, as there is of their lab tests.
 */
export const scanShowLabels = {
  waiting: "Waiting for you",
  all: "All scans in the hospital",
} as const;
export type ScanShow = keyof typeof scanShowLabels;

/**
 * Scan reports waiting for the doctor, or every scan ordered in the hospital, newest first, with
 * its report in whatever state.
 */
export const scanReviewQuery = (show: ScanShow, page: number) =>
  queryOptions({
    queryKey: reviewKeys.scans(show, page),
    queryFn: async (): Promise<ReviewPage<ScanReview>> => {
      if (show === "all") {
        const { count: total, results } = await request(allScansPageSchema, {
          url: "/api/radiology/orders/items",
          params: {
            // It must be told which; "in_progress" covers scans whose images are in.
            status: "pending,in_progress,completed,rejected",
            ordering: "-created_at",
            page,
            size: REVIEW_PAGE_SIZE,
          },
        });
        return { total, items: results };
      }
      const { count: total, results } = await request(scanReviewPageSchema, {
        url: "/api/radiology/results/pending",
        params: { page, size: REVIEW_PAGE_SIZE },
      });
      // One whose scan has another, approved report can't be reviewed any more.
      const items = results.filter(({ status }) => status !== "completed");
      return { total: total - (results.length - items.length), items };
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
    // The review lists and the patient's results both change. After a refusal too: it was likely
    // reviewed already, so what's on screen is out of date.
    onSettled: () => queryClient.invalidateQueries({ queryKey: doctorKeys.all }),
  });
}

/** A scan report on one of the patient's scans. */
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
  files: PrivateFile[];
};

/** `ScanOrderItemRead`: the report that counts, if there is one. */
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
        const report = currentReport(results ?? []);
        if (!report) return null;
        const scan: PatientScan = {
          id: report.sqid,
          scan: scan_info.name,
          orderedBy: order_info.ordered_by_info,
          orderedAt: order_info.created_at ?? null,
          reportedAt: report.reported_at ?? report.created_at,
          reporter: reporterOf(report),
          status: report.status,
          sections: sectionsOf(report),
          files: privateFiles(report.attachments, report.sqid, scan_info.name),
        };
        return scan;
      }),
  ),
});

/**
 * The patient's scan reports at this hospital (from the latest 100 scans), newest first. A scan
 * is only `completed` once the doctor approves its report, so those in progress are read too:
 * their reports are the ones waiting for the doctor.
 */
export const patientScansQuery = (hin: string) =>
  queryOptions({
    queryKey: [...doctorKeys.all, "patient-scans", hin] as const,
    ...FRESH_LINKS,
    queryFn: async (): Promise<PatientScan[]> => {
      const { results } = await request(patientScanPageSchema, {
        url: "/api/radiology/orders/items",
        params: {
          status: "completed,in_progress",
          patient: hin,
          ordering: "-created_at",
          size: 100,
        },
      });
      return results
        .filter((scan): scan is PatientScan => scan !== null)
        .sort((a, b) => compareTimes(b.reportedAt ?? "", a.reportedAt ?? ""));
    },
  });
