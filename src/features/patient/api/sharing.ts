import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { z } from "zod";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { paginated, request } from "@/lib/api";
import { fullName, optionalText, text } from "@/lib/staff-profile";
import { useActiveProfileStore } from "@/stores/active-profile-store";

// Sharing the record with one staff member, and the access history (the proxy, results and
// sharing handoff, 20 Dec): the patient picks a facility and a person there, what to share and
// for how long, confirms with a one-time code, and gets an access code to give them. Every call
// here needs the `share` power when acting for someone (`X-Acting-For`); a proxy without it gets
// a 403. TODO(api): the facilities that can see the record and the access the patient revoked
// have no endpoint yet; they stay in `pending-sharing.ts`.

/** Lists read at once: the API pages at most 100. TODO(api): read further pages past 100. */
const PAGE = { page: 1, size: 100 } as const;

/** Whose record: the person being viewed, so one person's shares never show as another's. */
function whose() {
  const { profile } = useActiveProfileStore.getState();
  return profile.kind === "self" ? "own" : profile.hin;
}

export const sharingKeys = {
  all: ["patient", "sharing"] as const,
  of: (what: string) => [...sharingKeys.all, whose(), what] as const,
  share: (id: string) => [...sharingKeys.of("shares"), id] as const,
};

/**
 * The parts of a record the design can share. The API shares only some of them
 * (`GET …/mine/kinds`); the others aren't offered. TODO(api): allergies, immunizations,
 * documents and the health summary can't be shared yet.
 */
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
export type RecordPart = (typeof recordParts)[number];

/** The API's kind codes for the parts it shares. */
const kindOfPart: Partial<Record<RecordPart, string>> = {
  lab_results: "lab_results",
  radiology: "radiology_reports",
  medications: "medications",
  visit_summaries: "visit_summaries",
};
const partOfKind = (kind: string) =>
  (Object.keys(kindOfPart) as RecordPart[]).find((part) => kindOfPart[part] === kind);
const partsOf = (kinds: unknown[]) =>
  kinds.flatMap((kind) => {
    const part = typeof kind === "string" ? partOfKind(kind) : undefined;
    return part ? [part] : [];
  });
export const kindsOf = (parts: RecordPart[]) => parts.flatMap((part) => kindOfPart[part] ?? []);

/** How long a share lasts: the API takes 30, 60, 90 or 365 days. */
export const shareDurations = ["30d", "60d", "90d", "1y"] as const;
export type ShareDuration = (typeof shareDurations)[number];
export const durationDays: Record<ShareDuration, number> = {
  "30d": 30,
  "60d": 60,
  "90d": 90,
  "1y": 365,
};

/** Why the patient is sharing: sent as the reason's text. */
export const shareReasons = [
  "second_opinion",
  "referral",
  "insurance",
  "personal",
  "other",
] as const;
export type ShareReason = (typeof shareReasons)[number];

const roleLabels: Record<string, string> = {
  doctor: "Doctor",
  nurse: "Nurse",
  pharmacist: "Pharmacist",
  lab_scientist: "Lab scientist",
  radiologist: "Radiologist",
  radiographer: "Radiographer",
};

/** `StaffMembershipBasicInfo`: someone a record can be shared with. */
const staffSchema = z
  .object({
    sqid: z.string(),
    firstname: text,
    lastname: text,
    role: optionalText,
    specialization: optionalText,
  })
  .transform((staff) => {
    const name = fullName(staff.firstname, staff.lastname) || "Staff member";
    return {
      id: staff.sqid,
      name: staff.role === "doctor" ? `Dr. ${name}` : name,
      /** "Doctor · Cardiology", "Pharmacist". */
      role:
        [staff.role ? (roleLabels[staff.role] ?? staff.role) : null, staff.specialization]
          .filter(Boolean)
          .join(" · ") || null,
    };
  });
export type SharingPerson = z.output<typeof staffSchema>;

/** `FacilityBasicInfo`. */
const facilitySchema = z
  .object({ sqid: z.string(), name: text, type: optionalText })
  .transform((facility) => ({ id: facility.sqid, name: facility.name || "A facility" }));

/** `PatientBasicInfo`: who started a share, or acted on it. */
const personSchema = z
  .object({ hin: z.string(), firstname: text, lastname: text })
  .transform((person) => ({ hin: person.hin, name: fullName(person.firstname, person.lastname) }));

const dateTime = z.string().nullable();

/** `RecordShare`: one share of the record (never one still waiting for its code). */
const shareSchema = z
  .object({
    sqid: z.string(),
    facility_info: facilitySchema.nullable(),
    staff_info: staffSchema.nullable(),
    kinds: z.array(z.unknown()),
    reason: text,
    status: z.enum(["active", "expired", "stopped"]).catch("expired"),
    starts_at: dateTime,
    ends_at: dateTime,
    stopped_at: dateTime,
    shared_by_info: personSchema.nullable(),
    accepted_at: dateTime,
    last_viewed_at: dateTime,
  })
  .transform((share) => ({
    id: share.sqid,
    recipient: {
      id: share.staff_info?.id ?? null,
      name: share.staff_info?.name ?? "A staff member",
      role: share.staff_info?.role ?? null,
      photoUrl: null,
    },
    facility: {
      id: share.facility_info?.id ?? null,
      name: share.facility_info?.name ?? "A facility",
      area: null,
    },
    items: partsOf(share.kinds),
    /** TODO(api): no access level on a share; every share is view only. */
    access: "view" as const,
    reason: share.reason || null,
    status: share.status,
    createdAt: share.starts_at ?? share.ends_at ?? "",
    expiresAt: share.ends_at ?? share.starts_at ?? "",
    stoppedAt: share.stopped_at,
    /** Who started it: the patient, a guardian or a proxy. */
    sharedBy: share.shared_by_info,
    /** `null` until the staff member enters the access code. */
    acceptedAt: share.accepted_at,
    lastViewedAt: share.last_viewed_at,
  }));
export type Share = z.output<typeof shareSchema>;
export type ShareAccess = Share["access"];

/** Every share of the record, whoever started it, newest started first. */
export const sharesQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("shares"),
    queryFn: () =>
      request(paginated(shareSchema), {
        url: "/api/patients/shares/mine",
        params: PAGE,
        headers: actingHeaders(),
      }),
    select: (page) => page.items,
  });

/** One share; `null` when there's no such share (unknown, someone else's, still waiting). */
export const shareDetailsQuery = (id: string) =>
  queryOptions({
    queryKey: sharingKeys.share(id),
    queryFn: () =>
      request(shareSchema, {
        url: `/api/patients/shares/mine/${encodeURIComponent(id)}`,
        headers: actingHeaders(),
      }).catch((error: unknown) => {
        if (isNotFound(error)) return null;
        throw error;
      }),
  });

const isNotFound = (error: unknown) => isAxiosError(error) && error.response?.status === 404;

const summarySchema = z
  .object({
    active: z.number(),
    expired: z.number(),
    stopped: z.number(),
    last_accessed_at: z.string().nullable(),
  })
  .transform((summary) => ({
    active: summary.active,
    expired: summary.expired,
    stopped: summary.stopped,
    /** When a staff member last read the record through any share. */
    lastAccessedAt: summary.last_accessed_at,
  }));
export type ShareSummary = z.output<typeof summarySchema>;

/** How many shares are active, expired and stopped, and the last read through any of them. */
export const shareSummaryQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("summary"),
    queryFn: () =>
      request(summarySchema, {
        url: "/api/patients/shares/mine/summary",
        headers: actingHeaders(),
      }),
  });

/** The parts of the record the API can share now, in the design's order. */
export const shareablePartsQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("kinds"),
    queryFn: () =>
      request(z.array(z.object({ code: z.string(), label: z.string() })), {
        url: "/api/patients/shares/mine/kinds",
        headers: actingHeaders(),
      }),
    select: (kinds): RecordPart[] => {
      const parts = partsOf(kinds.map((kind) => kind.code));
      return recordParts.filter((part) => parts.includes(part));
    },
    staleTime: 30 * 60_000,
  });

const publicFacilitySchema = z
  .object({ sqid: z.string(), name: text, type: optionalText, city: optionalText })
  .transform((facility) => ({
    id: facility.sqid,
    name: facility.name || facility.sqid,
    area: facility.city,
  }));
export type SharingFacility = z.output<typeof publicFacilitySchema>;

/**
 * Every active facility (`GET /api/auth/facilities/public`), by name, pharmacies too: a hospital's
 * lab, pharmacy and radiology unit are facilities of their own. TODO(api): reads the first 100;
 * the list takes `search`, for when there are more.
 */
export const sharingFacilitiesQuery = () =>
  queryOptions({
    queryKey: ["patient", "sharing", "facilities-public"] as const,
    queryFn: () =>
      request(paginated(publicFacilitySchema), {
        url: "/api/auth/facilities/public",
        params: PAGE,
      }),
    select: ({ items }) => items.toSorted((a, b) => a.name.localeCompare(b.name)),
    staleTime: 5 * 60_000,
  });

/** The people at `facility` a record can be shared with, matching `search`. */
export const sharingPeopleQuery = (facility: string, search: string) =>
  queryOptions({
    queryKey: ["patient", "sharing", "people", facility, search] as const,
    queryFn: () =>
      request(paginated(staffSchema), {
        url: "/api/patients/shares/staff",
        params: { facility, search: search || undefined, ...PAGE },
      }),
    select: (page) => page.items,
    enabled: !!facility,
    staleTime: 60_000,
  });

const actionSchema = z.enum([
  "record_viewed",
  "conversation_viewed",
  "record_dispensed",
  "share_created",
  "share_accepted",
  "share_changed",
  "share_stopped",
]);
export type AccessAction = z.output<typeof actionSchema>;

const kindSchema = z
  .enum(["lab_results", "radiology_reports", "medications", "visit_summaries"])
  .nullish()
  .catch(null);

/**
 * `AccessHistoryEntry`: someone opened the record or a chat, dispensed from the record, or a share
 * changed. Opening it again the same day adds no entry, so `created_at` is that day's first time.
 */
const accessEventSchema = z
  .object({
    sqid: z.string(),
    action: actionSchema,
    via_share: z.boolean(),
    staff_info: staffSchema.nullable(),
    actor_info: personSchema.nullable(),
    facility_info: facilitySchema.nullable(),
    share_sqid: z.string().nullish(),
    kind: kindSchema,
    share_reason: z.string().nullish(),
    created_at: z.string(),
  })
  .transform((entry) => ({
    id: entry.sqid,
    action: entry.action,
    /** The staff member (a read, a dispense, an accepted share), else who acted on the share. */
    viewer: {
      name: entry.staff_info?.name ?? entry.actor_info?.name ?? "Someone",
      role: entry.staff_info?.role ?? null,
    },
    /** Who acted on a share (the patient, a guardian or a proxy); `null` for staff entries. */
    actor: entry.actor_info,
    /** Done from the patient's side (a share started, changed or stopped), not by staff. */
    byPatient: !entry.staff_info,
    facility: entry.facility_info?.name ?? null,
    facilityId: entry.facility_info?.id ?? null,
    shareId: entry.share_sqid ?? null,
    /** Read through a share, not opened by the staff of a facility that holds the record. */
    viaShare: entry.via_share,
    /** What was read through a share. */
    kind: entry.kind ?? null,
    /** The share's reason; "" when it has none, `null` when no share was involved. */
    shareReason: entry.share_reason ?? null,
    at: entry.created_at,
  }));
export type AccessEvent = z.output<typeof accessEventSchema>;

/** A page of entries; one of a kind the app doesn't know yet is left out, not an error. */
const accessPageSchema = paginated(accessEventSchema.nullable().catch(null)).transform((page) => ({
  total: page.total,
  read: page.items.length,
  items: page.items.filter((entry) => entry !== null),
}));

const readAccessHistory = (params: { action?: AccessAction; facility?: string; page: number }) =>
  request(accessPageSchema, {
    url: "/api/audits/access-history/mine",
    params: { ...params, size: PAGE.size },
    headers: actingHeaders(),
  });

/** The latest 100 entries of who opened the record and what happened to the shares. */
export const accessHistoryQuery = () =>
  queryOptions({
    queryKey: sharingKeys.of("history"),
    queryFn: () => readAccessHistory({ page: 1 }),
    select: (page) => page.items,
  });

/** The whole history, newest first, a page at a time: all of it, one facility's or one action's. */
export const accessHistoryPagesQuery = (action: AccessAction | null, facility: string | null) =>
  infiniteQueryOptions({
    queryKey: [...sharingKeys.of("history-pages"), action, facility] as const,
    queryFn: ({ pageParam }) =>
      readAccessHistory({
        action: action ?? undefined,
        facility: facility ?? undefined,
        page: pageParam,
      }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      last.read > 0 && pages.reduce((sum, page) => sum + page.read, 0) < last.total
        ? pages.length + 1
        : undefined,
    select: ({ pages }) => {
      // An entry added since the first page was read pushes one onto the next page: show it once.
      const entries = new Map(pages.flatMap((page) => page.items.map((item) => [item.id, item])));
      return [...entries.values()];
    },
    placeholderData: keepPreviousData,
  });

export type ShareRequest = {
  facility: string;
  personId: string;
  items: RecordPart[];
  duration: ShareDuration;
  reason: ShareReason | null;
};

/** `ShareCodeSent`: a one-time code is on its way (or, starting again, the first still works). */
const codeSentSchema = z
  .object({
    sqid: z.string(),
    destination: z.string().nullable(),
    verify_phone_suggested: z.boolean().catch(false),
    code_expires_at: z.string().nullable(),
  })
  .transform((sent) => ({
    /** The share waiting for the code. */
    requestId: sent.sqid,
    /** Where the code went, masked ("+234••••••4567"); `null` when no code is live. */
    sentTo: sent.destination,
    /** The code went by email: suggest verifying a phone for next time. */
    byEmail: sent.verify_phone_suggested,
    expiresAt: sent.code_expires_at,
  }));
export type StartedShare = z.output<typeof codeSentSchema>;

const readySchema = z.looseObject({ access_code: z.string() }).transform((body, ctx) => {
  const share = shareSchema.safeParse(body);
  if (!share.success) {
    ctx.addIssue({ code: "custom", message: "The share in the reply couldn’t be read." });
    return z.NEVER;
  }
  return { share: share.data, accessCode: body.access_code };
});
export type ReadyShare = { share: Share; accessCode: string };

/** The labels sent as a share's reason. */
export const reasonLabels: Record<ShareReason, string> = {
  second_opinion: "Second opinion",
  referral: "Referral",
  insurance: "Insurance",
  personal: "Personal",
  other: "Other",
};

/**
 * Start a share: sends a one-time code to the signed-in account (by SMS, else email). Starting
 * again while one waits changes that one and sends no new code.
 */
export function useStartShare() {
  return useMutation({
    mutationFn: (share: ShareRequest) =>
      request(codeSentSchema, {
        method: "POST",
        url: "/api/patients/shares/mine",
        headers: actingHeaders(),
        data: {
          staff: share.personId,
          kinds: kindsOf(share.items),
          duration_days: durationDays[share.duration],
          ...(share.reason ? { reason: reasonLabels[share.reason] } : {}),
        },
      }),
  });
}

/** Send the one-time code again (waits 60, 120, 240, then 300 seconds between sends). */
export function useResendShareCode() {
  return useMutation({
    mutationFn: (requestId: string) =>
      request(codeSentSchema, {
        method: "POST",
        url: `/api/patients/shares/mine/${encodeURIComponent(requestId)}/resend-code`,
        headers: actingHeaders(),
      }),
  });
}

function useRefreshShares() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: sharingKeys.all });
}

/** Confirm with the one-time code: the share starts, and its access code comes back once. */
export function useVerifyShare() {
  const refresh = useRefreshShares();
  return useMutation({
    mutationFn: ({ requestId, code }: { requestId: string; code: string }) =>
      request(readySchema, {
        method: "POST",
        url: `/api/patients/shares/mine/${encodeURIComponent(requestId)}/confirm`,
        headers: actingHeaders(),
        data: { code },
      }),
    onSuccess: refresh,
  });
}

/** End a share now: the staff member loses access on their next request. */
export function useStopShare() {
  const refresh = useRefreshShares();
  return useMutation({
    mutationFn: (id: string) =>
      request(shareSchema, {
        method: "POST",
        url: `/api/patients/shares/mine/${encodeURIComponent(id)}/stop`,
        headers: actingHeaders(),
      }),
    onSuccess: refresh,
  });
}

export type ShareChange = {
  id: string;
  /** Replaces the whole list; left out when unchanged. */
  items?: RecordPart[];
  /** Counted from the share's start, not from today; left out when unchanged. */
  duration?: ShareDuration;
};

/** Change what a running share holds, or how long it lasts (from its start). */
export function useUpdateShare() {
  const refresh = useRefreshShares();
  return useMutation({
    mutationFn: ({ id, items, duration }: ShareChange) =>
      request(shareSchema, {
        method: "PATCH",
        url: `/api/patients/shares/mine/${encodeURIComponent(id)}`,
        headers: actingHeaders(),
        data: {
          ...(items ? { kinds: kindsOf(items) } : {}),
          ...(duration ? { duration_days: durationDays[duration] } : {}),
        },
      }),
    onSuccess: refresh,
  });
}
