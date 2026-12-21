import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { recordParts } from "@/features/patient/api/sharing";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): what Sharing & privacy needs that the API doesn't serve yet (the shares and the
// access history are real, in `sharing.ts`): the facilities that can see the record (and
// switching that off), the facility access the patient revoked, and how many of each part the
// record holds ("12 results"). On the mock dev server (`npm run dev`) these come from
// src/mocks/patient-sharing.ts and switching works there; on staging and live the lists are empty
// and switching fails with "… isn't available yet".

const PENDING = "/api/pending/patient/sharing";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

/** An action on the mock server in dev; everywhere else it fails, saying `what` can't be done yet. */
function pendingAction<T extends z.ZodType>(schema: T, what: string, path: string, data: unknown) {
  if (!mocked()) return Promise.reject(new NotAvailableYetError(what));
  return request(schema, { method: "POST", url: `${PENDING}${path}`, data });
}

const sharingKeys = {
  all: ["patient", "pending", "sharing"] as const,
  of: (what: string) => [...sharingKeys.all, what] as const,
};

const recordPartSchema = z.enum(recordParts);

const partCountSchema = z.object({ part: recordPartSchema, count: z.number() });
export type PartCount = z.output<typeof partCountSchema>;

/** How many of each part the record holds ("12 results"), for "Edit access". */
export const partCountsQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("parts"),
    queryFn: () => pendingRequest(z.array(partCountSchema), "/parts", []),
    staleTime: 5 * 60_000,
  });

const facilityAccessSchema = z.object({
  id: z.string(),
  name: z.string(),
  area: z.string().nullable(),
  photoUrl: z.string().nullable(),
  /** When it started treating the patient; `null` when it isn't treating them now. */
  treatingSince: z.string().nullable(),
  lastVisitAt: z.string().nullable(),
  /** Whether it can see the record now. */
  hasAccess: z.boolean(),
});
export type FacilityAccess = z.output<typeof facilityAccessSchema>;

/** The facilities that have treated the patient, and whether each can see the record. */
export const facilityAccessQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("facilities"),
    queryFn: () => pendingRequest(z.array(facilityAccessSchema), "/facilities", []),
  });

const revokedFacilitySchema = z.object({
  id: z.string(),
  name: z.string(),
  photoUrl: z.string().nullable(),
  revokedAt: z.string(),
});
export type RevokedFacility = z.output<typeof revokedFacilitySchema>;

/** The facilities whose access the patient switched off. (Ended proxies come from `family.ts`.) */
export const revokedFacilitiesQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("revoked"),
    queryFn: () => pendingRequest(z.array(revokedFacilitySchema), "/revoked", []),
  });

/** Let a facility see the record again, or stop it (which lists it under revoked). */
export function useSetFacilityAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, hasAccess }: { id: string; hasAccess: boolean }) =>
      pendingAction(
        facilityAccessSchema,
        hasAccess ? "Giving a facility access" : "Revoking a facility’s access",
        `/facilities/${encodeURIComponent(id)}`,
        { hasAccess },
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: sharingKeys.of("facilities") }),
        queryClient.invalidateQueries({ queryKey: sharingKeys.of("revoked") }),
      ]),
  });
}
