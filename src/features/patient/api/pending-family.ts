import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): what the Family & proxy screens need that the API doesn't serve yet: a dependant's
// photo, whether they have their own login, the ones who turned 18, the vaccines they're due and
// their growth (weight, height and BMI by age, with percentiles). On the mock dev server (`npm run dev`) these come from
// src/mocks/patient-family.ts; elsewhere they're empty.

const PENDING = "/api/pending/patient/family";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

const growthMetricSchema = z.object({
  unit: z.string(),
  /** The latest reading's percentile for the child's age, e.g. 50. */
  percentile: z.number().nullable(),
  /** Oldest first: one reading per year of age. */
  points: z.array(z.object({ ageYears: z.number(), value: z.number() })),
});
export type GrowthMetric = z.output<typeof growthMetricSchema>;

const dependantExtrasSchema = z.object({
  hin: z.string(),
  photoUrl: z.string().nullable(),
  /** They've finished setting up their own login, and the guardian still has access. */
  hasOwnLogin: z.boolean().default(false),
  vaccinesDue: z.array(
    z.object({
      name: z.string(),
      /** "YYYY-MM-DD". */
      dueBy: z.string(),
      /** "Any DocuHealth clinic". */
      where: z.string().nullable(),
    }),
  ),
  growth: z.object({
    weight: growthMetricSchema,
    height: growthMetricSchema,
    bmi: growthMetricSchema,
  }),
});
export type DependantExtras = z.output<typeof dependantExtrasSchema>;

const formerDependantSchema = z.object({
  hin: z.string(),
  name: z.string(),
  dob: z.string(),
  photoUrl: z.string().nullable(),
  accessEndedAt: z.string(),
});
export type FormerDependant = z.output<typeof formerDependantSchema>;

const FORMER_KEY = ["patient", "family", "pending", "former-dependants"] as const;

/** Dependants who turned 18 and now run their own record: the patient's access has ended. */
export const formerDependantsQuery = () =>
  queryOptions({
    queryKey: FORMER_KEY,
    queryFn: () => pendingRequest(z.array(formerDependantSchema), "/former-dependants", []),
  });

/** Take one of them off the patient's list. */
export function useRemoveFormerDependant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hin: string) =>
      mocked()
        ? request(z.unknown(), {
            method: "POST",
            url: `${PENDING}/former-dependants/${encodeURIComponent(hin)}/remove`,
          })
        : Promise.reject(new NotAvailableYetError("Removing a dependent")),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FORMER_KEY }),
  });
}

/** Each dependant's photo, due vaccines and growth, by HIN. */
export const dependantExtrasQuery = () =>
  queryOptions({
    queryKey: ["patient", "family", "pending", "dependants"] as const,
    queryFn: () => pendingRequest(z.array(dependantExtrasSchema), "/dependants", []),
  });
