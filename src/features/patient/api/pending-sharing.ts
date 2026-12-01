import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): the patient's Sharing & privacy screens have no API yet. docs/api/openapi.json has
// no record sharing, access codes, access logs, facility access or consent for patients (only the
// clinicians' SOAP-note sharing, staff audit logs and the proxies in `family.ts`, which these
// screens read as they are). Everything here is waiting on it: shares, their details and access
// codes, who viewed what, the facilities that can see the record (and switching that off), the
// facility access the patient revoked, and the people a patient can share with at a facility.
// On the mock dev server (`npm run dev`) it comes from src/mocks/patient-sharing.ts and the
// actions work there; on staging and live the lists are empty and the actions fail with
// "… isn't available yet". When the endpoints land, point these at the real paths.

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
  share: (id: string) => [...sharingKeys.of("shares"), id] as const,
};

/** The parts of a record a patient can share. */
export const recordParts = [
  "allergies",
  "immunizations",
  "radiology",
  "lab_results",
  "visit_summaries",
  "documents",
  "medications",
  "health_summary",
] as const;
const recordPartSchema = z.enum(recordParts);
export type RecordPart = z.output<typeof recordPartSchema>;

/** How long a share lasts. */
export const shareDurations = ["24h", "7d", "30d", "90d"] as const;
export type ShareDuration = (typeof shareDurations)[number];

/** Why the patient is sharing. */
export const shareReasons = [
  "second_opinion",
  "referral",
  "insurance",
  "personal",
  "other",
] as const;
export type ShareReason = (typeof shareReasons)[number];

/** What the recipient may do: look, look and download, or dispense from it (a pharmacy). */
const shareAccessSchema = z.enum(["view", "download", "dispensing"]);
export type ShareAccess = z.output<typeof shareAccessSchema>;

const shareSchema = z.object({
  id: z.string(),
  recipient: z.object({
    /** The person picked when sharing, to share with them again; `null` for a facility. */
    id: z.string().nullable().default(null),
    name: z.string(),
    role: z.string().nullable(),
    photoUrl: z.string().nullable().default(null),
  }),
  facility: z.object({ name: z.string(), area: z.string().nullable() }),
  items: z.array(recordPartSchema),
  access: shareAccessSchema.default("view"),
  createdAt: z.string(),
  expiresAt: z.string(),
  /** When the patient stopped it; `null` while it runs (until it expires). */
  stoppedAt: z.string().nullable(),
});
export type Share = z.output<typeof shareSchema>;

/** Every share the patient has made, running, stopped or expired. */
export const sharesQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("shares"),
    queryFn: () => pendingRequest(z.array(shareSchema), "/shares", []),
  });

const accessEventSchema = z.object({
  id: z.string(),
  viewer: z.object({ name: z.string(), role: z.string().nullable() }),
  facility: z.string().nullable(),
  /** The line under their name, e.g. "Garki Hospital, Abuja" or "Shared with Dr. John Doe". */
  place: z.string().nullable(),
  /** What they did: opened the record, dispensed from it, or (the patient) shared it. */
  action: z.enum(["viewed", "dispensing", "shared"]),
  /** The patient themselves, e.g. sharing it. */
  byPatient: z.boolean(),
  at: z.string(),
});
export type AccessEvent = z.output<typeof accessEventSchema>;

/** Who opened which part of the record, and when. */
export const accessHistoryQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("history"),
    queryFn: () => pendingRequest(z.array(accessEventSchema), "/history", []),
  });

const shareDetailsSchema = shareSchema.extend({
  /** Who made the share: `null` for the patient, else e.g. the proxy who shared for them. */
  sharedBy: z.string().nullable(),
  /** When the recipient last opened the record; `null` if they never did. */
  lastViewedAt: z.string().nullable(),
});
export type ShareDetails = z.output<typeof shareDetailsSchema>;

/** One share with who made it and when it was last opened; `null` when there's no such share. */
export const shareDetailsQuery = (id: string) =>
  queryOptions({
    queryKey: sharingKeys.share(id),
    queryFn: () =>
      pendingRequest(shareDetailsSchema.nullable(), `/shares/${encodeURIComponent(id)}`, null),
  });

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

const sharingPersonSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string().nullable(),
  facility: z.string(),
  facilityArea: z.string().nullable(),
});
export type SharingPerson = z.output<typeof sharingPersonSchema>;

/** The clinicians the patient can share with, at every facility. */
export const sharingPeopleQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("people"),
    queryFn: () => pendingRequest(z.array(sharingPersonSchema), "/people", []),
    staleTime: 5 * 60_000,
  });

export type ShareRequest = {
  facility: string;
  personId: string;
  items: RecordPart[];
  duration: ShareDuration;
  reason: ShareReason | null;
};

const startedSchema = z.object({
  /** The share waiting for the patient's code. */
  requestId: z.string(),
  /** Where the code went, e.g. "+234 ••• ••• 4821". */
  sentTo: z.string(),
});
export type StartedShare = z.output<typeof startedSchema>;

const readySchema = z.object({
  share: shareSchema,
  /** "7K492Q": what the clinician types in. */
  accessCode: z.string(),
  /** The secure link to the same access. */
  link: z.string(),
});
export type ReadyShare = z.output<typeof readySchema>;

/** Ask to share: sends the patient a one-time code to confirm it's them. */
export function useStartShare() {
  return useMutation({
    mutationFn: (share: ShareRequest) => pendingAction(startedSchema, "Sharing", "/shares", share),
  });
}

/** Send the one-time code again. */
export function useResendShareCode() {
  return useMutation({
    mutationFn: (requestId: string) =>
      pendingAction(
        startedSchema,
        "Sending the code again",
        `/requests/${encodeURIComponent(requestId)}/resend`,
        {},
      ),
  });
}

/** Confirm with the one-time code: the share starts and its access code comes back. */
export function useVerifyShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, code }: { requestId: string; code: string }) =>
      pendingAction(readySchema, "Sharing", `/requests/${encodeURIComponent(requestId)}/verify`, {
        code,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sharingKeys.of("shares") }),
  });
}

/** End a share now. */
export function useStopShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      pendingAction(shareSchema, "Stopping a share", `/shares/${encodeURIComponent(id)}/stop`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sharingKeys.of("shares") }),
  });
}

/** How long a changed share lasts from now ("Edit access"). */
export const editDurations = ["30d", "60d", "90d", "1y", "none"] as const;
export type EditDuration = (typeof editDurations)[number];

export type ShareChange = {
  id: string;
  items: RecordPart[];
  access: Exclude<ShareAccess, "dispensing">;
  duration: EditDuration;
};

/** Change what a running share holds, how, and how long it lasts (from now). */
export function useUpdateShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...change }: ShareChange) =>
      pendingAction(
        shareSchema,
        "Changing a share",
        `/shares/${encodeURIComponent(id)}/update`,
        change,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sharingKeys.of("shares") }),
  });
}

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
