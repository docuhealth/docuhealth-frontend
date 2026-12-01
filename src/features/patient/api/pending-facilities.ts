import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";

// TODO(api): what a facility's page needs that the API doesn't serve to patients yet: its
// address, phone and opening hours, and the documents it shared that aren't visit summaries
// (referral letters, discharge summaries, reports). Like api/pending.ts: demo data from
// src/mocks/patient-facilities.ts on the mock dev server, empty everywhere else. When an endpoint
// lands, point the query at it.

const PENDING = "/api/pending/patient";

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!(import.meta.env.DEV && env.VITE_ENABLE_MOCKS)) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

/** A document a facility shared with the patient, other than a visit summary. */
export const facilityDocumentSchema = z.object({
  id: z.string(),
  /** "Referral letter", "Discharge summary". */
  title: z.string(),
  /** What kind it is, in words: "Referral", "Report". */
  kind: z.string(),
  at: z.string(),
  /** Who wrote it: "Dr. Adaeze Okafor". */
  by: z.string().nullable(),
});
export type FacilityDocument = z.output<typeof facilityDocumentSchema>;

/** How to reach a facility and when it's open, by its name as visits give it. */
export const facilityDetailSchema = z.object({
  name: z.string(),
  /** "14 Allen Avenue, Ikeja, Lagos". */
  address: z.string().nullable(),
  phone: z.string().nullable(),
  /** "Mon – Sat · 8:00am – 6:00pm". */
  hours: z.string().nullable(),
  /** "Outpatient hours · Emergency open 24/7". */
  hoursNote: z.string().nullable(),
  documents: z.array(facilityDocumentSchema),
});
export type FacilityDetail = z.output<typeof facilityDetailSchema>;

export const facilityDetailsQuery = () =>
  queryOptions({
    queryKey: ["patient", "pending", "facility-details"] as const,
    queryFn: () => pendingRequest(z.array(facilityDetailSchema), "/facilities/details", []),
  });
