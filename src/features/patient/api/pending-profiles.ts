import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";

// TODO(api): what the "whose record?" switch needs that the API doesn't serve yet. Only visit
// summaries (`GET /api/records/summaries/{hin}`) accept a dependant's HIN, and nothing accepts the
// HIN of someone the patient is a proxy for: every other patient endpoint (`…/mine`,
// `/api/pharmacy/patients/drug-records`, `/api/patients/visits`) answers for the signed-in patient
// only, and no "acting for" parameter or header is documented. So another person's next
// appointment, immunizations, current medicines, allergies, latest result and head
// circumference come from here: the mock dev server's demo data (src/mocks/patient-profiles.ts),
// empty everywhere else.

const PENDING = "/api/pending/patient/profiles";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

const profileExtrasSchema = z.object({
  nextAppointment: z
    .object({
      /** ISO date-time. */
      at: z.string(),
      clinician: z.string().nullable(),
      department: z.string().nullable(),
      facility: z.string().nullable(),
      status: z.enum(["pending", "confirmed"]),
    })
    .nullable(),
  immunizations: z.object({ upToDate: z.number(), total: z.number(), due: z.number() }).nullable(),
  currentMedications: z.number().nullable(),
  allergies: z.number().nullable(),
  latestResult: z.object({ name: z.string(), at: z.string() }).nullable(),
  /** A child's head circumference by age, with the WHO typical range for their age and sex. */
  headCircumference: z
    .object({
      unit: z.string(),
      percentile: z.number().nullable(),
      /** Oldest first. */
      points: z.array(z.object({ ageMonths: z.number(), value: z.number() })),
      typical: z.object({ low: z.number(), high: z.number() }).nullable(),
    })
    .nullable(),
});
export type ProfileExtras = z.output<typeof profileExtrasSchema>;

export const NO_PROFILE_EXTRAS: ProfileExtras = {
  nextAppointment: null,
  immunizations: null,
  currentMedications: null,
  allergies: null,
  latestResult: null,
  headCircumference: null,
};

/** What the app knows about another person's record (a dependant, or someone it's a proxy for). */
export const profileExtrasQuery = (hin: string) =>
  queryOptions({
    queryKey: ["patient", "profiles", "pending", hin] as const,
    queryFn: () =>
      pendingRequest(profileExtrasSchema, `/${encodeURIComponent(hin)}`, NO_PROFILE_EXTRAS),
    enabled: !!hin,
  });
