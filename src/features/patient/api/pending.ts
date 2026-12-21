import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";

// TODO(api): records the patient screens are designed for but the API doesn't serve to patients
// yet (docs/backend-gaps-v2-migration.md, "Patient dashboard"). Each has the shape its screen
// needs. On the mock dev server (`npm run dev`) they come from src/mocks/patient-pending.ts so
// the populated screens can be seen and worked on; on staging and live they're empty until the
// endpoint exists, and the screens show their empty states. When an endpoint lands, point its
// query at the real path, parse the real reply, and drop it from `pendingRequest`.

const PENDING = "/api/pending/patient";

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!(import.meta.env.DEV && env.VITE_ENABLE_MOCKS)) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

const pendingKeys = {
  all: ["patient", "pending"] as const,
  of: (what: string) => [...pendingKeys.all, what] as const,
};

/**
 * Facts about the patient the API doesn't serve yet: immunization counts, what they owe, glucose.
 * (Blood group, genotype and documents are real now: api/health-records.ts.)
 */
export const healthProfileSchema = z.object({
  immunizations: z.object({ doses: z.number(), due: z.number() }),
  /** Naira owed across facilities. */
  outstandingBill: z.number().nullable(),
  glucose: z.object({ value: z.number(), at: z.string(), context: z.string() }).nullable(),
});
export type HealthProfile = z.output<typeof healthProfileSchema>;

const emptyProfile: HealthProfile = {
  immunizations: { doses: 0, due: 0 },
  outstandingBill: null,
  glucose: null,
};

export const healthProfileQuery = () =>
  queryOptions({
    queryKey: pendingKeys.of("profile"),
    queryFn: () => pendingRequest(healthProfileSchema, "/profile", emptyProfile),
  });

/** A scan's report and images, keyed by the scan pages' id (`{visitId}-{index}`). */
export const scanReportSchema = z.object({
  scanId: z.string(),
  /** Where it is: done, images taken, a specialist reviewing, or the report is ready. */
  stage: z.enum(["scanned", "captured", "reviewing", "ready"]),
  scannedAt: z.string(),
  capturedAt: z.string().nullable(),
  images: z.number(),
  bodyPart: z.string().nullable(),
  type: z.string().nullable(),
  reportedBy: z.string().nullable(),
  reportedAt: z.string().nullable(),
  impression: z.string().nullable(),
  findings: z.string().nullable(),
});
export type ScanReport = z.output<typeof scanReportSchema>;

export const scanReportsQuery = () =>
  queryOptions({
    queryKey: pendingKeys.of("scan-reports"),
    queryFn: () => pendingRequest(z.array(scanReportSchema), "/scan-reports", []),
  });

/** A lab test's values, keyed by the visit and the test's name. */
export const labResultSchema = z.object({
  visitId: z.string(),
  test: z.string(),
  values: z.array(
    z.object({
      name: z.string(),
      value: z.string(),
      unit: z.string(),
      flag: z.enum(["normal", "low", "high"]),
    }),
  ),
});
export type LabResult = z.output<typeof labResultSchema>;

export const labResultsQuery = () =>
  queryOptions({
    queryKey: pendingKeys.of("lab-results"),
    queryFn: () => pendingRequest(z.array(labResultSchema), "/lab-results", []),
  });

/** What kind of visit it was, and what comes next, keyed by the visit's id. */
export const visitDetailSchema = z.object({
  visitId: z.string(),
  type: z.enum(["outpatient", "admission", "emergency", "lab"]),
  /** For an admission: nights stayed, and whether they've been discharged. */
  nights: z.number().nullable(),
  discharged: z.boolean(),
  nextSteps: z.array(
    z.object({ kind: z.enum(["visit", "test"]), title: z.string(), detail: z.string() }),
  ),
});
export type VisitDetail = z.output<typeof visitDetailSchema>;

export const visitDetailsQuery = () =>
  queryOptions({
    queryKey: pendingKeys.of("visit-details"),
    queryFn: () => pendingRequest(z.array(visitDetailSchema), "/visit-details", []),
  });

/** Who prescribed and dispensed a medicine, keyed by the drug record's id. */
/**
 * What drug records still don't say (the prescriber, hospital, pharmacy and end date now come on
 * the record itself, 19 Dec handoff).
 */
export const medicationDetailSchema = z.object({
  drugId: z.string(),
  dispensedBy: z.string().nullable(),
  refills: z.string().nullable(),
  paymentStatus: z.enum(["paid", "unpaid", "covered"]).nullable(),
  /** How to take it, in plain words. */
  instructions: z.string().nullable(),
});
export type MedicationDetail = z.output<typeof medicationDetailSchema>;

export const medicationDetailsQuery = () =>
  queryOptions({
    queryKey: pendingKeys.of("medication-details"),
    queryFn: () => pendingRequest(z.array(medicationDetailSchema), "/medication-details", []),
  });
