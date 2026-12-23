import type { Gender, Power, ProxyGrant } from "@/features/patient/api/family";
import { POWERS } from "@/features/patient/api/family";
import type { GrowthMetric } from "@/features/patient/api/pending-family";
import type { TrendBucket } from "@/features/patient/lib/vitals";
import { ageOn, formatDay, plural } from "@/lib/format";

/** What each power is called where it's asked for, shown and accepted. */
export const powerInfo: Record<
  Power,
  {
    /** In a row's summary: "View, Book, Pay". */
    short: string;
    /** On the review's list and the home page's request: "Message providers". */
    name: string;
    /** On its switch when asking someone: "Message". */
    askName: string;
    /** Under its switch when asking someone. */
    ask: string;
    /** Under its switch on the proxy's access page. */
    detail: string;
  }
> = {
  view: {
    short: "View",
    name: "View records",
    askName: "View records",
    ask: "Results, medications and appointments",
    detail: "See selected parts of your record",
  },
  book: {
    short: "Book",
    name: "Book appointments",
    askName: "Book appointments",
    ask: "Book and change visits for you",
    detail: "Book and manage appointments",
  },
  message: {
    short: "Message",
    name: "Message providers",
    askName: "Message",
    ask: "Message your care teams",
    detail: "Message your care teams",
  },
  pay: {
    short: "Pay",
    name: "Pay bills",
    askName: "Pay bills",
    ask: "Pay hospital bills on your behalf",
    detail: "View and pay bills",
  },
  manage: {
    short: "Manage",
    name: "Manage account",
    askName: "Manage account",
    ask: "Update your account details",
    detail: "Update your account details",
  },
  share: {
    short: "Share",
    name: "Share records",
    askName: "Share records",
    ask: "Share your records with others",
    detail: "Share your records with others",
  },
};

/** The powers "Add a Proxy" offers; the access page offers all of them. */
export const REQUEST_POWERS: Power[] = ["view", "book", "message", "pay"];

/** "View, Book, Pay", in the API's order. */
export function powerSummary(powers: Power[]) {
  return POWERS.filter((power) => powers.includes(power))
    .map((power) => powerInfo[power].short)
    .join(", ");
}

/** What a proxy can be to the patient who adds them, as "Add a Proxy" offers it. */
export const PROXY_RELATIONSHIPS = [
  "Spouse",
  "Parent",
  "Child",
  "Sibling",
  "Friend",
  "Caregiver",
  "Other",
] as const;

/** How the patient is related to a child they add. */
export const DEPENDANT_RELATIONSHIPS = {
  mother: "Mother",
  father: "Father",
  grandparent: "Grandparent",
  sibling: "Sibling",
  aunt_uncle: "Aunt / Uncle",
  legal_guardian: "Legal guardian",
  other: "Other",
} as const;

const relationshipKey = (relationship: string) =>
  relationship
    .trim()
    .toLowerCase()
    .replace(/[\s/]+/g, "_")
    .replace(/_+/g, "_");

/** "Mother", "Aunt / Uncle", from a dependant's `relationship` (the key sent, or any text). */
export function relationshipLabel(relationship: string) {
  const key = relationshipKey(relationship) as keyof typeof DEPENDANT_RELATIONSHIPS;
  const label = DEPENDANT_RELATIONSHIPS[key] as string | undefined;
  return label ?? relationship.charAt(0).toUpperCase() + relationship.slice(1);
}

/**
 * Who a dependant is to the patient, from how the patient is related to them: "Your child" for
 * a mother or father, "Your grandchild", "Your sister", "Your nephew", "Your ward" for a legal
 * guardian; "Your dependent" for anything else or no relationship.
 */
export function dependantRelation(dependant: { relationship: string | null; gender: Gender }) {
  const { gender } = dependant;
  const pick = (female: string, male: string, other: string) =>
    gender === "female" ? female : gender === "male" ? male : other;
  switch (dependant.relationship && relationshipKey(dependant.relationship)) {
    case "mother":
    case "father":
    case "parent":
      return "Your child";
    case "grandparent":
    case "grandmother":
    case "grandfather":
      return "Your grandchild";
    case "sibling":
    case "brother":
    case "sister":
      return pick("Your sister", "Your brother", "Your sibling");
    case "aunt_uncle":
    case "aunt":
    case "uncle":
      return pick("Your niece", "Your nephew", "Your niece or nephew");
    case "legal_guardian":
    case "guardian":
      return "Your ward";
    default:
      return "Your dependent";
  }
}

/** "Yes", "No", or null when not known. */
export const yesNo = (value: boolean | null) => (value === null ? null : value ? "Yes" : "No");

export const GENDERS: Partial<Record<Gender, string>> = {
  male: "Male",
  female: "Female",
  other: "Other",
};

const DAY = 24 * 60 * 60 * 1000;
/** A proxy request expires when it's this many days old, unanswered. */
const REQUEST_DAYS = 3;
/**
 * "No end": the API needs a whole number of days (at least 1, no upper limit), so "no end"
 * asks for 100 years. TODO(api): no way to ask for a grant that never ends.
 */
export const NO_END_DAYS = 36_500;

export const DURATIONS = [
  { days: 30, label: "30 days" },
  { days: 60, label: "60 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "1 year" },
  { days: NO_END_DAYS, label: "No end" },
];

const addDays = (from: Date, days: number) => new Date(from.getTime() + days * DAY);

/** Grants that still matter: pending (and not yet expired) or accepted (and not yet over). */
export function liveGrants(grants: ProxyGrant[], now = new Date()) {
  return grants.filter((grant) => {
    if (grant.status === "pending") {
      return addDays(new Date(grant.createdAt), REQUEST_DAYS) > now;
    }
    return grant.status === "accepted" && (!grant.endsAt || new Date(grant.endsAt) > now);
  });
}

/**
 * On a grant the signed-in patient holds, `relationship` is what *they* are to the person who
 * gave it (PR 300): "You are their caregiver". Null when it's empty or says nothing ("Other").
 */
export function heldRelationship(grant: Pick<ProxyGrant, "relationship">) {
  const relationship = grant.relationship?.trim().toLowerCase();
  return relationship && relationship !== "other" ? `You are their ${relationship}` : null;
}

/** "You are their child · View, Book, Pay", for someone the patient helps. */
export function heldGrantLine(grant: ProxyGrant) {
  return [heldRelationship(grant), powerSummary(grant.powers)].filter(Boolean).join(" · ");
}

/** "Spouse · View, Book, Pay", for the patient's own proxy: what the proxy is to them. */
export function grantLine(grant: ProxyGrant) {
  return [grant.relationship, powerSummary(grant.powers)].filter(Boolean).join(" · ");
}

/** "Request expires in 3 days" (or "in 1 day", "today"). */
export function requestExpiry(grant: ProxyGrant, now = new Date()) {
  const left = Math.ceil(
    (addDays(new Date(grant.createdAt), REQUEST_DAYS).getTime() - now.getTime()) / DAY,
  );
  return left <= 0 ? "Request expires today" : `Request expires in ${plural(left, "day")}`;
}

/** When the access ends: `ends_at` once accepted, else its length from now; null for "no end". */
function accessEnds(grant: Pick<ProxyGrant, "durationDays" | "endsAt">, now = new Date()) {
  if (grant.durationDays >= NO_END_DAYS) return null;
  return grant.endsAt ? new Date(grant.endsAt) : addDays(now, grant.durationDays);
}

/** "Access until 1 May 2027", or "No end date". */
export function accessLine(grant: Pick<ProxyGrant, "durationDays" | "endsAt">, now = new Date()) {
  const ends = accessEnds(grant, now);
  return ends ? `Access until ${formatDay(ends)}` : "No end date";
}

/** When access of `days` counting from `from` ends (far off for "no end"). */
export const durationEnds = (days: number, from: Date) => addDays(from, days);

/** Under the "How long?" chips. `from`: when the proxy accepted (else the length starts now). */
export function durationHint(days: number, now = new Date(), from: Date | null = null) {
  if (days >= NO_END_DAYS) return "Access lasts until you end it.";
  const ends = durationEnds(days, from ?? now);
  if (ends <= now) return "That would end their access already. Remove their access instead.";
  return `Access ends ${formatDay(ends)}. We’ll remind you before then.`;
}

/** "Access ended today", "Access ended 14 Mar 2031". */
export function endedLine(at: string | null, now = new Date()) {
  if (!at) return "No access";
  const ended = formatDay(new Date(at));
  return `Access ended ${ended === formatDay(now) ? "today" : ended}`;
}

/** The grant `hin` gave the patient that's accepted and still running, if any. */
export const grantFrom = (held: ProxyGrant[], hin: string, now = new Date()) =>
  liveGrants(held, now).find((grant) => grant.status === "accepted" && grant.patient.hin === hin) ??
  null;

/** "her", "him" or "them". */
export function pronoun(gender: Gender) {
  return gender === "female" ? "her" : gender === "male" ? "him" : "them";
}

/** "6 years", "1 year", or "8 months" for a baby. */
export function ageWords(dob: string, now = new Date()) {
  const birth = new Date(dob);
  const years = ageOn(birth, now);
  if (years >= 1) return plural(years, "year");
  const months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    now.getMonth() -
    birth.getMonth() -
    (now.getDate() < birth.getDate() ? 1 : 0);
  return plural(Math.max(0, months), "month");
}

/** "Age 6", or "8 months" for a baby. */
export function ageShort(dob: string, now = new Date()) {
  const years = ageOn(new Date(dob), now);
  return years >= 1 ? `Age ${years}` : ageWords(dob, now);
}

/**
 * The page's subtitle: "1 dependent · 1 proxy pending", "2 dependents · no proxy", or "No one
 * added yet".
 */
export function familySubtitle(dependants: number, proxies: ProxyGrant[]) {
  if (!dependants && !proxies.length) return "No one added yet";
  const pending = proxies.filter((grant) => grant.status === "pending").length;
  const active = proxies.length - pending;
  return [
    dependants ? plural(dependants, "dependent") : null,
    active ? plural(active, "proxy", "proxies") : null,
    pending ? `${plural(pending, "proxy", "proxies")} pending` : null,
    proxies.length ? null : "no proxy",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "50th percentile". */
export function percentileLabel(percentile: number) {
  const tens = percentile % 100;
  const suffix =
    tens >= 11 && tens <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[percentile % 10] ?? "th");
  return `${percentile}${suffix} percentile`;
}

/** A growth measure as the chart's bars: one per year of age. */
export function growthBuckets(metric: GrowthMetric): TrendBucket[] {
  return metric.points.map((point) => ({
    key: String(point.ageYears),
    label: `${point.ageYears}y`,
    longLabel: `Age ${point.ageYears}`,
    values: [point.value],
  }));
}
