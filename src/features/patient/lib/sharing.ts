import type { ProxyGrant } from "@/features/patient/api/family";
import type {
  AccessEvent,
  FacilityAccess,
  EditDuration,
  PartCount,
  RecordPart,
  RevokedFacility,
  Share,
  ShareAccess,
  ShareDuration,
  ShareReason,
  SharingPerson,
} from "@/features/patient/api/pending-sharing";
import { liveGrants } from "@/features/patient/lib/family";
import { formatDay, formatDayMonth, plural } from "@/lib/format";
import { compareTimes } from "@/lib/compare-times";

// The Sharing & privacy screens: what each share is called, whether it still runs, and who the
// patient can pick. TODO(api): the shares themselves come from api/pending-sharing.ts.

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

export const durationLabels: Record<ShareDuration, string> = {
  "24h": "24 hours",
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
};

export const reasonLabels: Record<ShareReason, string> = {
  second_opinion: "Second opinion",
  referral: "Referral",
  insurance: "Insurance",
  personal: "Personal",
  other: "Other",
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
  if (share.stoppedAt) return "ended";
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

/** Facilities to share with: the patient's own first, then any others with people to pick. */
export function sharingFacilities(own: string[], people: SharingPerson[]) {
  return [...new Set([...own, ...people.map((person) => person.facility)])];
}

/** The people at `facility` whose name or role matches `search`. */
export function peopleAt(people: SharingPerson[], facility: string, search: string) {
  const query = search.trim().toLowerCase();
  return people.filter(
    (person) =>
      person.facility === facility &&
      (!query ||
        person.name.toLowerCase().includes(query) ||
        (person.role ?? "").toLowerCase().includes(query)),
  );
}

/** "7K492Q" → "7K4 - 92Q", as the success panel shows it. */
export function formatAccessCode(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)} - ${code.slice(3)}` : code;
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

/** The "Your shares" chips: every share, the running ones, or the ended ones. */
export type ShareFilter = "all" | "active" | "expired";

/** The shares a chip shows, running first (ending soonest), then ended (latest first). */
export function filterShares(shares: Share[], filter: ShareFilter, now = new Date()) {
  const { running, ended } = sortShares(shares, now);
  if (filter === "active") return running;
  if (filter === "expired") return ended;
  return [...running, ...ended];
}

/** How many shares each chip holds. */
export function shareCounts(shares: Share[], now = new Date()): Record<ShareFilter, number> {
  const { running, ended } = sortShares(shares, now);
  return { all: shares.length, active: running.length, expired: ended.length };
}

/** "1 active · 3 expired", "1 active", or "None yet". */
export function sharesSummary(shares: Share[], now = new Date()) {
  const counts = shareCounts(shares, now);
  if (!counts.all) return "None yet";
  return [
    counts.active ? `${counts.active} active` : null,
    counts.expired ? `${counts.expired} expired` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export const accessLabels: Record<ShareAccess, string> = {
  view: "View only",
  download: "View and download",
  dispensing: "Dispensing",
};

/** A share's tag: Active, Stopped, Dispensing (an ended pharmacy share) or Expired. */
export function shareTag(share: Share, now = new Date()) {
  if (shareStatus(share, now) !== "ended") return { tone: "success", label: "Active" } as const;
  if (share.stoppedAt) return { tone: "error", label: "Stopped" } as const;
  if (share.access === "dispensing") return { tone: "neutral", label: "Dispensing" } as const;
  return { tone: "neutral", label: "Expired" } as const;
}

/** "Ends 21 Oct 2026 · View only", "Ended 30 Jun 2026" or "Stopped by you · 2 Mar 2026". */
export function shareLine(share: Share, now = new Date()) {
  if (share.stoppedAt) return `Stopped by you · ${formatDay(new Date(share.stoppedAt))}`;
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

export const editDurationLabels: Record<EditDuration, string> = {
  "30d": "30 days",
  "60d": "60 days",
  "90d": "90 days",
  "1y": "1 year",
  none: "No end",
};

const editDays: Record<Exclude<EditDuration, "none">, number> = {
  "30d": 30,
  "60d": 60,
  "90d": 90,
  "1y": 365,
};

/** "Edit access" starts from the length closest to what's left of the share ("No end" past 2 years). */
export function closestEditDuration(share: Share, now = new Date()): EditDuration {
  const left = (new Date(share.expiresAt).getTime() - now.getTime()) / 86_400_000;
  if (left > 730) return "none";
  const [closest] = (Object.keys(editDays) as (keyof typeof editDays)[]).sort(
    (a, b) => Math.abs(editDays[a] - left) - Math.abs(editDays[b] - left),
  );
  return closest ?? "30d";
}

/** Under the "How long?" chips. */
export function editEndHint(duration: EditDuration, now = new Date()) {
  if (duration === "none") return "Access lasts until you stop sharing.";
  const ends = new Date(now.getTime() + editDays[duration] * 86_400_000);
  return `Access will end on ${formatDay(ends)}. You can stop sharing at any time.`;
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
export function lastViewedLine(events: AccessEvent[]) {
  const latest = events.reduce<string | null>(
    (last, event) => (!last || event.at > last ? event.at : last),
    null,
  );
  return latest ? `Last viewed ${formatDay(new Date(latest))}` : "No views yet";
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

/** An access event's tag: Viewed, Dispensing or Shared. */
export function accessEventTag(event: AccessEvent) {
  return {
    viewed: { tone: "info", label: "Viewed" },
    dispensing: { tone: "neutral", label: "Dispensing" },
    shared: { tone: "brand", label: "Shared" },
  }[event.action] as { tone: "info" | "neutral" | "brand"; label: string };
}

/** The Access history chips: the patient's own facilities, then any other that opened it. */
export function accessFacilities(own: string[], events: AccessEvent[]) {
  return [
    ...new Set([
      ...own,
      ...events.flatMap((event) => (event.facility && !event.byPatient ? [event.facility] : [])),
    ]),
  ];
}

/** The events at `facility` (all when `null`), newest first. */
export function eventsAt(events: AccessEvent[], facility: string | null) {
  return events
    .filter((event) => !facility || event.facility === facility)
    .sort((a, b) => compareTimes(b.at, a.at));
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
