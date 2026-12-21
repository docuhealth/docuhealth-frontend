import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";

// TODO(api): what the lab's side of a test has that the patient's list
// (`GET /api/lab/test-order-items/mine`, api/results.ts) doesn't: the specimen and method, what
// the test looks at, what each value means and the patient's earlier readings of it, word
// (qualitative) results and amendments. On the mock dev server these come from
// src/mocks/patient-results.ts, keyed by the test's sqid; elsewhere they're empty and the pages
// show what the list has.

const PENDING = "/api/pending/patient/results";

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!(import.meta.env.DEV && env.VITE_ENABLE_MOCKS)) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

/** One value the lab measured, with its normal range and the patient's earlier readings. */
const reportValueSchema = z.object({
  name: z.string(),
  value: z.string(),
  unit: z.string(),
  flag: z.enum(["normal", "low", "high"]),
  /** The normal range's ends as the lab prints them ("13.0"), either may be open. */
  low: z.string().nullable(),
  high: z.string().nullable(),
  /** What the value means for the patient, in plain words. */
  about: z.string().nullable(),
  /** Earlier readings of the same value, for the trend chart. */
  history: z.array(z.object({ at: z.string(), value: z.number() })),
});

/** What the lab says about a test beyond its list row, keyed by the test's sqid (`item`). */
export const labReportSchema = z.object({
  item: z.string(),
  specimen: z.string().nullable(),
  method: z.string().nullable(),
  /** What the test looks at, in plain words. */
  about: z.string().nullable(),
  /** The values with their meaning and history; empty to use the list row's. */
  values: z.array(reportValueSchema),
  /** A result that's a word, not a number: "Negative", "Not detected". */
  qualitative: z
    .object({
      result: z.string(),
      finding: z.string(),
      normal: z.boolean(),
      explanation: z.string().nullable(),
    })
    .nullable(),
  /** The lab corrected the result after it was first shared. */
  amendment: z
    .object({
      at: z.string(),
      summary: z.string(),
      changes: z.array(z.object({ name: z.string(), from: z.string(), to: z.string() })),
      reason: z.string().nullable(),
      by: z.string().nullable(),
    })
    .nullable(),
});
export type LabReport = z.output<typeof labReportSchema>;

export const labReportsQuery = () =>
  queryOptions({
    queryKey: ["patient", "pending", "lab-reports"] as const,
    queryFn: () => pendingRequest(z.array(labReportSchema), "/reports", []),
  });
