import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { paginated, request } from "@/lib/api";
import { FRESH_LINKS, privateFiles } from "@/lib/private-files";

// The patient's lab tests and scans, with how far along each is and, once accepted, its result
// (`GET /api/lab/test-order-items/mine`, `GET /api/radiology/orders/items/mine`, the 20 Dec
// handoff). Both need the `view` power when acting for someone, so they send `X-Acting-For`.

const PAGE = { page: 1, size: 100 } as const;

const resultKeys = {
  labs: (hin: string | null) => ["patient", "results", "labs", hin ?? "own"] as const,
  scans: (hin: string | null) => ["patient", "results", "scans", hin ?? "own"] as const,
};

/** A step on the way to a result; `at` is null when it isn't reached (or wasn't timed). */
const stepSchema = z.object({ step: z.string(), at: z.string().nullable() });
export type ResultStep = z.output<typeof stepSchema>;

/** `FacilityBasicInfo`: the laboratory or radiology unit that did it. */
const unitSchema = z
  .object({ name: z.string(), sqid: z.string() })
  .transform(({ name, sqid }) => ({ id: sqid, name }));

/** Text that may come as one string or a list of them (scan reports send lists). */
const reportText = z
  .union([z.string(), z.array(z.string())])
  .nullish()
  .transform((value) => {
    const text = Array.isArray(value)
      ? value
          .map((line) => line.trim())
          .filter(Boolean)
          .join("\n\n")
      : value?.trim();
    return text || null;
  });

/** `PatientLabTestListItem`: a test ordered for the patient, with or without its result. */
const labItemSchema = z
  .object({
    sqid: z.string(),
    test_info: z.object({ name: z.string(), category: z.string().nullish() }),
    facility_info: unitSchema.nullish(),
    ordered_at: z.string(),
    ordered_by: z.string().nullish(),
    visit_info: z.object({ hospital: z.string().nullish(), date: z.string() }).nullish(),
    /** `ordered`, `received_by_lab`, `sample_collected`, `result_ready` or `not_done`. */
    current_step: z.string(),
    steps: z.array(stepSchema).catch([]),
    rejection_reason: z.string().nullish(),
    result_info: z
      .object({
        parameters_info: z.array(
          z.object({
            name: z.string(),
            unit: z.string().nullish(),
            value: z.string(),
            ref_low: z.number().nullish(),
            ref_high: z.number().nullish(),
            ref_text: z.string().nullish(),
          }),
        ),
        interpretation: z.string().nullish(),
        clinical_correlation: z.string().nullish(),
        comments: z.string().nullish(),
      })
      .nullish(),
  })
  .transform((item) => ({
    id: item.sqid,
    name: item.test_info.name,
    laboratory: item.facility_info ?? null,
    orderedAt: item.ordered_at,
    orderedBy: item.ordered_by?.trim() || null,
    visit: item.visit_info
      ? { hospital: item.visit_info.hospital?.trim() || null, at: item.visit_info.date }
      : null,
    step: item.current_step,
    steps: item.steps,
    rejection: item.rejection_reason?.trim() || null,
    /** Null until a doctor accepts the result. */
    result: item.result_info
      ? {
          values: item.result_info.parameters_info.map((value) => ({
            name: value.name,
            value: value.value,
            unit: value.unit ?? "",
            low: value.ref_low ?? null,
            high: value.ref_high ?? null,
            rangeText: value.ref_text?.trim() || null,
          })),
          interpretation: item.result_info.interpretation?.trim() || null,
          correlation: item.result_info.clinical_correlation?.trim() || null,
          comments: item.result_info.comments?.trim() || null,
        }
      : null,
  }));
export type LabItem = z.output<typeof labItemSchema>;

/** `PatientScanListItem`: a scan ordered for the patient, with or without its report. */
const scanItemSchema = z
  .object({
    sqid: z.string(),
    scan_info: z.object({ name: z.string() }),
    facility_info: unitSchema.nullish(),
    ordered_at: z.string(),
    /** `ordered`, `received`, `image_collected`, `result_ready` or `not_done`. */
    current_step: z.string(),
    steps: z.array(stepSchema).catch([]),
    rejection_reason: z.string().nullish(),
    result_info: z
      .object({
        findings: reportText,
        impression: reportText,
        recommendation: reportText,
        reporter_name: z.string().nullish(),
        reporter_specialty: z.string().nullish(),
        reported_at: z.string().nullish(),
        attachments: z.unknown(),
      })
      .nullish(),
  })
  .transform((item) => ({
    id: item.sqid,
    name: item.scan_info.name,
    unit: item.facility_info ?? null,
    orderedAt: item.ordered_at,
    step: item.current_step,
    steps: item.steps,
    rejection: item.rejection_reason?.trim() || null,
    /** Null until the report is approved. */
    report: item.result_info
      ? {
          findings: item.result_info.findings,
          impression: item.result_info.impression,
          recommendation: item.result_info.recommendation,
          reportedBy:
            [item.result_info.reporter_name?.trim(), item.result_info.reporter_specialty?.trim()]
              .filter(Boolean)
              .join(", ") || null,
          reportedAt: item.result_info.reported_at ?? null,
          files: privateFiles(item.result_info.attachments, item.sqid, item.scan_info.name),
        }
      : null,
  }));
export type ScanItem = z.output<typeof scanItemSchema>;

/** Every lab test ordered for `hin` (null: the signed-in patient), newest first. */
export const myLabTestsQuery = (hin: string | null) =>
  queryOptions({
    queryKey: resultKeys.labs(hin),
    queryFn: () =>
      request(paginated(labItemSchema), {
        url: "/api/lab/test-order-items/mine",
        params: PAGE,
        headers: actingHeaders(hin),
      }),
    select: (page) => page.items,
  });

/** Every scan ordered for `hin` (null: the signed-in patient), newest first. */
export const myScansQuery = (hin: string | null) =>
  queryOptions({
    queryKey: resultKeys.scans(hin),
    queryFn: () =>
      request(paginated(scanItemSchema), {
        url: "/api/radiology/orders/items/mine",
        params: PAGE,
        headers: actingHeaders(hin),
      }),
    select: (page) => page.items,
    ...FRESH_LINKS,
  });
