import {
  type Dependant,
  type Gender,
  POWERS,
  type Power,
  type ProxyGrant,
} from "@/features/patient/api/family";
import type { DependantExtras } from "@/features/patient/api/pending-family";
import type { ProfileExtras } from "@/features/patient/api/pending-profiles";
import type { VisitSummary } from "@/features/patient/api/schemas";
import {
  accessLine,
  ageWords,
  dependantRelation,
  liveGrants,
  percentileLabel,
} from "@/features/patient/lib/family";
import type { TrendBucket } from "@/features/patient/lib/vitals";
import { formatDayMonth } from "@/lib/format";
import type { ActiveProfile } from "@/stores/active-profile-store";

/** Someone whose record the patient is viewing instead of their own. */
export type ViewedPerson = {
  kind: "dependant" | "proxy";
  hin: string;
  name: string;
  firstName: string;
  dob: string;
  gender: Gender;
  /** What the patient may do: everything for a dependant, the grant's powers for a proxy. */
  powers: Power[];
  /** The grant that lets the patient act for them; null for a dependant. */
  grant: ProxyGrant | null;
};

/** Whose record is showing: the patient's own, someone else's, or not known yet. */
export type ViewedState = "self" | "loading" | ViewedPerson;

export const isOther = (state: ViewedState): state is ViewedPerson =>
  state !== "self" && state !== "loading";

/** Grants the patient can act on now: accepted and not yet over. */
export function activeHeldGrants(held: ProxyGrant[], now = new Date()) {
  return liveGrants(held, now).filter((grant) => grant.status === "accepted");
}

function dependantPerson(dependant: Dependant): ViewedPerson {
  return {
    kind: "dependant",
    hin: dependant.hin,
    name: dependant.name,
    firstName: dependant.firstName,
    dob: dependant.dob,
    gender: dependant.gender,
    powers: [...POWERS],
    grant: null,
  };
}

function proxyPerson(grant: ProxyGrant): ViewedPerson {
  return {
    kind: "proxy",
    hin: grant.patient.hin,
    name: grant.patient.name,
    firstName: grant.patient.firstName,
    dob: grant.patient.dob,
    gender: grant.patient.gender,
    powers: grant.powers,
    grant,
  };
}

/**
 * Who `profile` is, from the dependants and held grants (`undefined` while they load). A
 * dependant who's gone, or a grant that's ended or expired, is "self": back to their own record.
 */
export function resolveProfile(
  profile: ActiveProfile,
  dependants: Dependant[] | undefined,
  held: ProxyGrant[] | undefined,
  now = new Date(),
): ViewedState {
  if (profile.kind === "self") return "self";
  if (profile.kind === "dependant") {
    if (!dependants) return "loading";
    const dependant = dependants.find((candidate) => candidate.hin === profile.hin);
    return dependant ? dependantPerson(dependant) : "self";
  }
  if (!held) return "loading";
  const grant = activeHeldGrants(held, now).find((candidate) => candidate.id === profile.grantId);
  return grant ? proxyPerson(grant) : "self";
}

/** "Your child · 6 years" under a dependant in the menu, from the patient's relationship to them. */
export function dependantLine(dependant: Dependant, now = new Date()) {
  return `${dependantRelation(dependant)} · ${ageWords(dependant.dob, now)}`;
}

/** The line under the banner's title. */
export function bannerLine(person: ViewedPerson, now = new Date()) {
  if (person.kind === "dependant") {
    return ["Dependent", ageWords(person.dob, now), `HIN ${person.hin}`].join(" · ");
  }
  const { grant } = person;
  return [grant?.relationship || null, `HIN ${person.hin}`, grant ? accessLine(grant, now) : null]
    .filter(Boolean)
    .join(" · ");
}

/** What a page shows while viewing someone else. */
export type PageAccess = "show" | "not-yet" | "not-shared";

/** Pages that are the signed-in patient's own account, whoever's record is showing. */
const ACCOUNT_PAGES = [
  "/patient/family",
  "/patient/settings",
  "/patient/help",
  // The signed-in person's own notifications, whoever's record is open.
  "/patient/notifications",
];

/**
 * Record pages that read only data fetched by HIN, which the API serves for a dependant: visit
 * summaries (`GET /api/records/summaries/{hin}`) and what's worked out from them. Any `…/mine`
 * data they also use is left out while viewing someone else (`useOwnQuery`).
 */
const DEPENDANT_PAGES = [
  "/patient/health/conditions",
  "/patient/health/results",
  "/patient/health/scans",
  "/patient/health/visits",
  "/patient/health/growth",
];

/** The power a proxy needs for a section; every other record page needs "view". */
const SECTION_POWERS: [string, Power][] = [
  ["/patient/bills", "pay"],
  ["/patient/messages", "message"],
  ["/patient/sharing", "share"],
];

const under = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/**
 * Whether the page at `pathname` can show `person`'s record. Everything else would show the
 * signed-in patient's own data (the API answers `…/mine` for them only) under the other person's
 * name, so it says "not available yet", or "hasn't shared this" when a proxy lacks the power.
 * TODO(api): no endpoint takes a proxy's patient, so a proxy sees only the home page.
 */
export function pageAccess(pathname: string, person: ViewedPerson): PageAccess {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/patient") return "show";
  if (ACCOUNT_PAGES.some((base) => under(path, base))) return "show";
  if (person.kind === "dependant") {
    return DEPENDANT_PAGES.some((base) => under(path, base)) ? "show" : "not-yet";
  }
  const power = SECTION_POWERS.find(([base]) => under(path, base))?.[1] ?? "view";
  return person.powers.includes(power) ? "not-yet" : "not-shared";
}

/** "6m", "1y", "2y": a child's age under a growth chart. */
export function ageMonthsLabel(months: number) {
  return months < 12 ? `${months}m` : `${Math.round((months / 12) * 10) / 10}y`;
}

/** "6 months", "2 years": the same age in full, for the tooltip and table. */
function ageMonthsLong(months: number) {
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  const years = Math.round((months / 12) * 10) / 10;
  return `${years} year${years === 1 ? "" : "s"}`;
}

/** Head circumference readings as chart points, oldest first. */
export function headBuckets(
  metric: NonNullable<ProfileExtras["headCircumference"]>,
): TrendBucket[] {
  return metric.points.map((point) => ({
    key: String(point.ageMonths),
    label: ageMonthsLabel(point.ageMonths),
    longLabel: `Age ${ageMonthsLong(point.ageMonths)}`,
    values: [point.value],
  }));
}

/** "Next: 2 Nov · Paediatrics · LUTH" on the Appointments tile. */
export function nextAppointmentLine(next: NonNullable<ProfileExtras["nextAppointment"]>) {
  return [`Next: ${formatDayMonth(new Date(next.at))}`, next.department, next.facility]
    .filter(Boolean)
    .join(" · ");
}

/** "20.4 kg · 116 cm · 50th percentile" on the Growth tile; null with no readings. */
export function growthLine(growth: DependantExtras["growth"]) {
  const weight = growth.weight.points.at(-1);
  const height = growth.height.points.at(-1);
  const parts = [
    weight ? `${weight.value} ${growth.weight.unit}` : null,
    height ? `${height.value} ${growth.height.unit}` : null,
    weight && growth.weight.percentile !== null ? percentileLabel(growth.weight.percentile) : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** "Malaria test · 12 Oct": the newest lab test in the visit summaries (newest first). */
export function latestLabLine(visits: VisitSummary[]) {
  const visit = visits.find((each) => each.labTests.length);
  const test = visit?.labTests[0];
  return visit && test ? `${test.name} · ${formatDayMonth(new Date(visit.at))}` : null;
}

/** "her", "his" or "their": "You're her proxy". */
export function possessive(gender: Gender) {
  return gender === "female" ? "her" : gender === "male" ? "his" : "their";
}
