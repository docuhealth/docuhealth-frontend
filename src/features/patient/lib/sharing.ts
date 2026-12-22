import type { ProxyGrant } from "@/features/patient/api/family";
import type {
  FacilityAccess,
  PartCount,
  RevokedFacility,
} from "@/features/patient/api/pending-sharing";
import {
  type AccessAction,
  type AccessEvent,
  durationDays,
  type RecordPart,
  type Share,
  type ShareAccess,
  type ShareDuration,
  type ShareSummary,
  shareDurations,
} from "@/features/patient/api/sharing";
import { liveGrants } from "@/features/patient/lib/family";
import { formatDateCommaTime, formatDay, formatDayMonth, plural } from "@/lib/format";
import { compareTimes } from "@/lib/compare-times";

// The Sharing & privacy screens: what each share is called, whether it still runs, and what the
// access history says. The shares and history come from api/sharing.ts.

/** The page's tabs: Share my record, Access history, Privacy & consent. */
export const sharingTabs = ["share", "history", "privacy"] as const;
export type SharingTab = (typeof sharingTabs)[number];

/** The "What do you want to share?" chips, in the design's order. */
export const recordPartLabels: Record<RecordPart, string> = {
  allergies: "Allergies",
  immunizations: "Immunizations",
  radiology: "Radiology reports",
  lab_results: "Lab results",
  visit_summaries: "Visit summaries",
  documents: "Documents",
  medications: "Current medications",
  health_summary: "Health summary",
};

/** Shorter names for the list of what a share holds: "Health summary, Medications". */
const shortLabels: Partial<Record<RecordPart, string>> = { medications: "Medications" };

/** The lengths a share can have. TODO(api): no 24 hours, 7 days or "No end" yet. */
export const durationLabels: Record<ShareDuration, string> = {
  "30d": "30 days",
  "60d": "60 days",
  "90d": "90 days",
  "1y": "1 year",
};

/** "Health summary, Medications". */
export function sharedItems(items: RecordPart[]) {
  return items.map((item) => shortLabels[item] ?? recordPartLabels[item]).join(", ");
}

/** A share ends "soon" within this long of its expiry. */
const SOON_MS = 3 * 86_400_000;

export type ShareStatus = "active" | "expiring" | "ended";

/** Running, running but ending within 3 days, or stopped / expired. */
export function shareStatus(share: Share, now = new Date()): ShareStatus {
  if (share.status !== "active" || share.stoppedAt) return "ended";
  const left = new Date(share.expiresAt).getTime() - now.getTime();
  if (left <= 0) return "ended";
  return left <= SOON_MS ? "expiring" : "active";
}

/** The shares that still run, ending soonest first, and the ended ones, latest first. */
export function sortShares(shares: Share[], now = new Date()) {
  const running = shares
    .filter((share) => shareStatus(share, now) !== "ended")
    .sort((a, b) => compareTimes(a.expiresAt, b.expiresAt));
  const ended = shares
    .filter((share) => shareStatus(share, now) === "ended")
    .sort((a, b) => compareTimes(b.stoppedAt ?? b.expiresAt, a.stoppedAt ?? a.expiresAt));
  return { running, ended };
}

/** "ABC Hospital, Ikeja". */
export function facilityLabel(facility: { name: string; area: string | null }) {
  return [facility.name, facility.area].filter(Boolean).join(", ");
}

/** "7K492Q" → "7K4-92Q", as the success panel shows it (the staff side ignores the dash). */
export function formatAccessCode(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

const longDay = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "29 October 2026". */
export function formatExpiry(at: string) {
  return longDay.format(new Date(at));
}

/** How many digits the one-time code has. */
export const SHARE_CODE_LENGTH = 6;

/** The "Your shares" chips: every share, or the active, expired or stopped ones. */
export type ShareFilter = "all" | "active" | "expired" | "stopped";

const isStopped = (share: Share) => share.status === "stopped" || !!share.stoppedAt;

/** The shares a chip shows, running first (ending soonest), then ended (latest first). */
export function filterShares(shares: Share[], filter: ShareFilter, now = new Date()) {
  const { running, ended } = sortShares(shares, now);
  if (filter === "active") return running;
  if (filter === "expired") return ended.filter((share) => !isStopped(share));
  if (filter === "stopped") return ended.filter(isStopped);
  return [...running, ...ended];
}

/** How many shares each chip holds. */
export function shareCounts(shares: Share[], now = new Date()): Record<ShareFilter, number> {
  const { running, ended } = sortShares(shares, now);
  const stopped = ended.filter(isStopped).length;
  return {
    all: shares.length,
    active: running.length,
    expired: ended.length - stopped,
    stopped,
  };
}

/** "1 active · 3 expired · 2 stopped", "1 active", or "None yet". */
export function sharesSummary(summary: ShareSummary) {
  const parts = [
    summary.active ? `${summary.active} active` : null,
    summary.expired ? `${summary.expired} expired` : null,
    summary.stopped ? `${summary.stopped} stopped` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "None yet";
}

/** TODO(api): a share has no access level yet, so every share is view only. */
export const accessLabels: Record<ShareAccess, string> = { view: "View only" };

/** A share's tag: Active, Stopped or Expired. */
export function shareTag(share: Share, now = new Date()) {
  if (shareStatus(share, now) !== "ended") return { tone: "success", label: "Active" } as const;
  if (isStopped(share)) return { tone: "error", label: "Stopped" } as const;
  return { tone: "neutral", label: "Expired" } as const;
}

/** The staff member has this long after the share starts to enter the access code. */
const ACCEPT_DAYS = 7;

/**
 * While a running share waits for the staff member to enter the code: "Not yet accepted · the
 * code works until 28 Dec", or, past 7 days, that the code can't be used any more. `null` once
 * accepted, or once it ended.
 */
export function acceptLine(share: Share, now = new Date()) {
  if (share.acceptedAt || shareStatus(share, now) === "ended") return null;
  const lastDay = new Date(new Date(share.createdAt).getTime() + ACCEPT_DAYS * 86_400_000);
  return lastDay <= now
    ? "Not accepted in time: the access code no longer works. Stop this share and share again."
    : `Not yet accepted · the access code works until ${formatDay(lastDay)}`;
}

/** "Ends 21 Oct 2026 · View only", "Ended 30 Jun 2026" or "Stopped · 2 Mar 2026". */
export function shareLine(share: Share, now = new Date()) {
  if (isStopped(share)) {
    return `Stopped · ${formatDay(new Date(share.stoppedAt ?? share.expiresAt))}`;
  }
  const ends = formatDay(new Date(share.expiresAt));
  return shareStatus(share, now) === "ended"
    ? `Ended ${ends}`
    : `Ends ${ends} · ${accessLabels[share.access]}`;
}

/** "1 Jun - 30 Jun 2026" once it ended, "Since 28 Sep 2026" while it runs. */
export function sharePeriod(share: Share, now = new Date()) {
  const start = new Date(share.createdAt);
  if (shareStatus(share, now) !== "ended") return `Since ${formatDay(start)}`;
  const end = new Date(share.stoppedAt ?? share.expiresAt);
  const from = start.getFullYear() === end.getFullYear() ? formatDayMonth(start) : formatDay(start);
  return `${from} - ${formatDay(end)}`;
}

/** "Lab results, medications, allergies": what a share holds, as a sentence. */
export function includedParts(items: RecordPart[]) {
  const text = sharedItems(items).toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Edit access" starts from the share's length (start to end), or the closest one. */
export function closestEditDuration(share: Share): ShareDuration {
  const length =
    (new Date(share.expiresAt).getTime() - new Date(share.createdAt).getTime()) / 86_400_000;
  const [closest] = shareDurations.toSorted(
    (a, b) => Math.abs(durationDays[a] - length) - Math.abs(durationDays[b] - length),
  );
  return closest ?? "30d";
}

/** When a share of `duration` ends: lengths count from the share's start, not from today. */
export const editEnds = (share: Share, duration: ShareDuration) =>
  new Date(new Date(share.createdAt).getTime() + durationDays[duration] * 86_400_000);

/** Under the "How long?" chips. */
export function editEndHint(share: Share, duration: ShareDuration, now = new Date()) {
  const ends = editEnds(share, duration);
  if (ends <= now) return "That would end the share already. Stop sharing instead.";
  return `Counted from when you shared it, access will end on ${formatDay(ends)}. You can stop sharing at any time.`;
}

const countWords: Partial<Record<RecordPart, [string, string]>> = {
  lab_results: ["result", "results"],
  medications: ["active", "active"],
  allergies: ["allergy", "allergies"],
  radiology: ["scan", "scans"],
  visit_summaries: ["visit", "visits"],
  immunizations: ["record", "records"],
  documents: ["document", "documents"],
};

/** "12 results", "3 active", "1 allergy"; `null` for a part without a count. */
export function partCountLabel(part: RecordPart, counts: PartCount[]) {
  const count = counts.find((each) => each.part === part)?.count;
  const words = countWords[part];
  return count === undefined || !words ? null : plural(count, words[0], words[1]);
}

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

/** "Treating facility · since 2019", or "Last visit Jun 2026". */
export function facilityAccessLine(facility: FacilityAccess) {
  if (facility.treatingSince) {
    return `Treating facility · since ${new Date(facility.treatingSince).getFullYear()}`;
  }
  return facility.lastVisitAt
    ? `Last visit ${monthYear.format(new Date(facility.lastVisitAt))}`
    : null;
}

/** "Last viewed 29 Sep 2026", or "No views yet". */
export function lastViewedLine(lastAt: string | null) {
  return lastAt ? `Last viewed ${formatDay(new Date(lastAt))}` : "No views yet";
}

/** How many people can act for the patient now: accepted grants that haven't ended. */
export function actingProxies(grants: ProxyGrant[], now = new Date()) {
  return new Set(
    liveGrants(grants, now)
      .filter((grant) => grant.status === "accepted")
      .map((grant) => grant.proxy.hin),
  ).size;
}

/** "2 people can act for you", or "No one can act for you". */
export function proxiesLine(count: number) {
  return count ? `${plural(count, "person", "people")} can act for you` : "No one can act for you";
}

/** A facility's access or a proxy's grant the patient took back. */
export type RevokedPermission = {
  id: string;
  name: string;
  photoUrl: string | null;
  /** "Facility access" or "Proxy access · Brother". */
  detail: string;
  revokedAt: string;
};

/**
 * Revoked facility access, and the proxy grants that were ended, latest first.
 * TODO(api): a grant has no "ended at", so an ended grant's `ends_at` stands in for it.
 */
export function revokedPermissions(facilities: RevokedFacility[], grants: ProxyGrant[]) {
  const proxies = grants
    .filter((grant) => grant.status === "ended")
    .map((grant): RevokedPermission => ({
      id: `proxy-${grant.id}`,
      name: grant.proxy.name,
      photoUrl: null,
      detail: ["Proxy access", grant.relationship].filter(Boolean).join(" · "),
      revokedAt: grant.endsAt ?? grant.createdAt,
    }));
  return [
    ...facilities.map((facility): RevokedPermission => ({
      id: `facility-${facility.id}`,
      name: facility.name,
      photoUrl: facility.photoUrl,
      detail: "Facility access",
      revokedAt: facility.revokedAt,
    })),
    ...proxies,
  ].sort((a, b) => compareTimes(b.revokedAt, a.revokedAt));
}

type Tone = "info" | "neutral" | "brand" | "success" | "error";

const actionTags: Record<AccessAction, { tone: Tone; label: string }> = {
  record_viewed: { tone: "info", label: "Opened" },
  conversation_viewed: { tone: "info", label: "Chat" },
  record_dispensed: { tone: "neutral", label: "Dispensed" },
  share_created: { tone: "brand", label: "Shared" },
  share_accepted: { tone: "success", label: "Accepted" },
  share_changed: { tone: "brand", label: "Changed" },
  share_stopped: { tone: "error", label: "Stopped" },
};

/** The Access history's action chips. */
export const accessActionLabels: Record<AccessAction, string> = {
  record_viewed: "Opened",
  conversation_viewed: "Chat opened",
  record_dispensed: "Dispensed",
  share_created: "Shared",
  share_accepted: "Accepted",
  share_changed: "Changed",
  share_stopped: "Stopped",
};

/** An access event's tag: Opened, Chat, Dispensed, Shared, Accepted, Changed or Stopped. */
export const accessEventTag = (event: AccessEvent) => actionTags[event.action];

/**
 * The Access history's facility chips: the facilities on the entries loaded so far. TODO(api):
 * no list of the facilities in a patient's history, so one first seen on a later page is missing.
 */
export function accessFacilities(events: AccessEvent[]) {
  const found = new Map<string, string>();
  for (const { facilityId, facility } of events) {
    if (facilityId && facility) found.set(facilityId, facility);
  }
  return [...found].map(([id, name]) => ({ id, name }));
}

/**
 * The person an entry names: "You" for the patient themselves, else the staff member, or the
 * guardian or proxy who acted on the share.
 */
export function accessEventName(event: AccessEvent, ownHin: string) {
  if (event.actor && event.actor.hin === ownHin) return "You";
  return event.viewer.name;
}

const kindRead: Record<NonNullable<AccessEvent["kind"]>, string> = {
  lab_results: "lab results",
  radiology_reports: "radiology reports",
  medications: "medications",
  visit_summaries: "visit summaries",
};

/** What a read was: the record opened by a facility's staff, what you shared, or a chat. */
function whatWasOpened(event: AccessEvent) {
  if (event.action === "conversation_viewed") return "Opened your chat";
  if (event.action !== "record_viewed") return null;
  if (!event.viaShare) return "Opened your record";
  return event.kind ? `Viewed the ${kindRead[event.kind]} you shared` : "Viewed what you shared";
}

/**
 * The line under an entry's name: what was opened, where, and a share's reason ("Viewed the lab
 * results you shared · Lagoon General Hospital · Second opinion").
 */
export function accessEventLine(event: AccessEvent) {
  return [whatWasOpened(event), event.facility, event.shareReason].filter(Boolean).join(" · ");
}

/**
 * When an entry happened. A read stands for that whole day (opening it again adds no entry), so
 * only its day shows; anything else has its time.
 */
export function accessEventWhen(event: AccessEvent) {
  const at = new Date(event.at);
  return event.action === "record_viewed" || event.action === "conversation_viewed"
    ? formatDay(at)
    : formatDateCommaTime(at);
}

/** The banner over Access history: "1 active share" and "Dr. John Doe · ends 21 Oct". */
export function activeSharesBanner(running: Share[]) {
  const [first] = running;
  if (!first) return null;
  const names = running.map((share) => share.recipient.name);
  return {
    title: plural(running.length, "active share"),
    detail:
      running.length === 1
        ? `${first.recipient.name} · ends ${formatDayMonth(new Date(first.expiresAt))}`
        : names.join(", "),
    /** The one share, to manage it; several open "Your shares". */
    shareId: running.length === 1 ? first.id : null,
  };
}
