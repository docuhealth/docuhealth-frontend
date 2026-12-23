import { HttpResponse, http } from "msw";
import { env } from "@/env";
import {
  maskContact,
  mockViewerHin,
  oneSignupContact,
  saveMockSession,
  tooSoon,
} from "@/mocks/auth";
import {
  chinonso,
  ownLogins,
  type Person,
  seun,
  store,
  temi,
  upgrades,
  yearsAgo,
} from "@/mocks/demo-people";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

// The demo patient's family (src/features/patient/api/family.ts, pending-family.ts): two
// children, Damilola (6) and Temi (13, old enough for her own login), Seun (18), whose record he now
// runs himself, no proxies yet, and a request from Grace Adeyemi to be her proxy, so every
// flow can be tried. Asking HIN 123-456-789-0100 to be a proxy finds no one (404); any other HIN
// finds Folake Adeyemi. Changes live in memory until the page reloads.

const DAY = 24 * 60 * 60 * 1000;
const isoDate = (date: Date) => date.toISOString().slice(0, 10);

type Dependant = Person & {
  middlename: string | null;
  id_card_generated: boolean;
  /** The demo patient's guardian link to them, as "Add a dependent" sent it. */
  relationship: string | null;
  is_primary_contact: boolean | null;
  can_consent: boolean | null;
};
type Grant = {
  sqid: string;
  patient_info: Person;
  proxy_info: Person;
  granted_by_info: Person;
  relationship: string;
  powers: string[];
  duration_days: number;
  status: "pending" | "accepted" | "declined" | "ended" | "expired";
  created_at: string;
  accepted_at: string | null;
  ends_at: string | null;
};

const me = chinonso;
const grace: Person = {
  hin: "55190221",
  firstname: "Grace",
  lastname: "Adeyemi",
  gender: "female",
  dob: "1962-09-03",
};
const folake = (hin: string): Person => ({
  hin,
  firstname: "Folake",
  lastname: "Adeyemi",
  gender: "female",
  dob: "1990-02-14",
});

/** The HIN that finds no one, digits only. */
const UNKNOWN_HIN = "1234567890100";

const growth = {
  weight: { unit: "kg", percentile: 50, values: [9, 11, 13, 16.1, 18.2, 20.4] },
  height: { unit: "cm", percentile: 55, values: [74, 86, 95, 102, 109, 116] },
  bmi: { unit: "kg/m²", percentile: 45, values: [16.4, 14.9, 14.4, 15.5, 15.3, 15.2] },
};
const teenGrowth = {
  weight: { unit: "kg", percentile: 50, values: [25.6, 28.9, 32.4, 36.9, 41.5, 45.8] },
  height: { unit: "cm", percentile: 52, values: [128, 133, 138, 144, 151, 157] },
  bmi: { unit: "kg/m²", percentile: 48, values: [15.6, 16.3, 17, 17.8, 18.2, 18.6] },
};
const points = (values: number[], from = 1) =>
  values.map((value, index) => ({ ageYears: from + index, value }));

/** What Seun shares with his parent since turning 18; both their logins see it. */
const parentGrant = store<Grant | null>("docuhealth-mock-parent-grant", null);
/** When the parent's access last ended: on Seun's birthday, or when he switched it off. */
export const parentAccessEndedAt = () => {
  const grant = parentGrant.read();
  return grant?.status === "ended" && grant.ends_at ? grant.ends_at : `${yearsAgo(0, 5)}T08:00:00Z`;
};
const isSeun = () => mockViewerHin() === seun.hin;
/** The demo's teen and new adult have no dependants, and nobody asked them to be a proxy. */
const isParent = () => !isSeun() && mockViewerHin() !== temi.hin;

function seed() {
  const damilola: Dependant = {
    hin: "55120934",
    firstname: "Damilola",
    lastname: "Adeyemi",
    middlename: null,
    gender: "male",
    dob: yearsAgo(6),
    id_card_generated: false,
    relationship: "father",
    is_primary_contact: true,
    can_consent: true,
  };
  const temiAsDependant: Dependant = { ...damilola, ...temi };
  const request: Grant = {
    sqid: "grant-grace",
    patient_info: grace,
    proxy_info: me,
    granted_by_info: grace,
    // What the signed-in patient is to her.
    relationship: "Child",
    powers: ["view", "book", "message"],
    duration_days: 180,
    status: "pending",
    created_at: new Date().toISOString(),
    accepted_at: null,
    ends_at: null,
  };
  return {
    dependants: [damilola, temiAsDependant],
    // Off the parent's list once they remove him.
    formerDependants: [seun],
    given: [] as Grant[],
    held: [request],
    extras: [
      {
        hin: damilola.hin,
        photoUrl: null,
        vaccinesDue: [
          {
            name: "MMR booster",
            dueBy: isoDate(new Date(Date.now() + 30 * DAY)),
            where: "Any DocuHealth clinic",
          },
        ],
        growth: Object.fromEntries(
          Object.entries(growth).map(([key, { unit, percentile, values }]) => [
            key,
            { unit, percentile, points: points(values) },
          ]),
        ),
      },
      {
        hin: temi.hin,
        photoUrl: null,
        vaccinesDue: [],
        growth: Object.fromEntries(
          Object.entries(teenGrowth).map(([key, { unit, percentile, values }]) => [
            key,
            { unit, percentile, points: points(values, 8) },
          ]),
        ),
      },
    ],
  };
}

let state = seed();

/** Back to the demo data, e.g. between tests. */
export function resetFamilyMocks() {
  state = seed();
  parentGrant.clear();
  ownLogins.clear();
  upgrades.clear();
}

const page = <T>(results: T[]) =>
  HttpResponse.json({ count: results.length, next: null, previous: null, results });

const findGrant = (sqid: string) =>
  [parentGrant.read()].find((grant) => grant?.sqid === sqid) ??
  state.given.find((grant) => grant.sqid === sqid) ??
  state.held.find((grant) => grant.sqid === sqid);

let nextId = 1;

export const patientFamilyHandlers = [
  http.get(api("/api/patients/dependants"), () => page(isParent() ? state.dependants : [])),

  http.post(api("/api/patients/dependants"), async ({ request }) => {
    const body = (await request.json()) as Partial<Record<string, string | boolean>>;
    const text = (value: string | boolean | undefined) => (typeof value === "string" ? value : "");
    const dependant: Dependant = {
      hin: String(5_519_000_000_000 + nextId++ * 117),
      firstname: text(body.firstname),
      lastname: text(body.lastname),
      middlename: null,
      gender: text(body.gender) || "unknown",
      dob: text(body.dob),
      id_card_generated: false,
      relationship: text(body.relationship) || null,
      is_primary_contact: body.is_primary_contact === true,
      can_consent: body.can_consent === true,
    };
    state.dependants = [dependant, ...state.dependants];
    return HttpResponse.json(dependant, { status: 201 });
  }),

  http.get(api("/api/patients/proxies/held"), () => {
    const shared = parentGrant.read();
    return page(isParent() ? [...state.held, ...(shared ? [shared] : [])] : []);
  }),
  http.get(api("/api/patients/proxies"), () => {
    if (isParent()) return page(state.given);
    const shared = parentGrant.read();
    return page(isSeun() && shared ? [shared] : []);
  }),

  http.post(api("/api/patients/proxies"), async ({ request }) => {
    const body = (await request.json()) as {
      proxy?: string;
      relationship?: string;
      powers?: string[];
      duration_days?: number;
    };
    const hin = (body.proxy ?? "").replace(/\D/g, "");
    if (hin === UNKNOWN_HIN) {
      return HttpResponse.json({ detail: "No patient matches the given query." }, { status: 404 });
    }
    // Seun lets his parent back in: accepted at once, as the design has it. TODO(api): on the API
    // the parent has to accept first.
    if (isSeun() && hin === me.hin) {
      const days = Number(body.duration_days ?? 60);
      const shared: Grant = {
        sqid: "grant-seun",
        patient_info: seun,
        proxy_info: me,
        granted_by_info: seun,
        relationship: body.relationship ?? "Parent",
        powers: body.powers ?? [],
        duration_days: days,
        status: "accepted",
        created_at: new Date().toISOString(),
        accepted_at: new Date().toISOString(),
        ends_at: new Date(Date.now() + days * DAY).toISOString(),
      };
      parentGrant.save(shared);
      return HttpResponse.json(shared, { status: 201 });
    }
    const grant: Grant = {
      sqid: `grant-${nextId++}`,
      patient_info: me,
      proxy_info: folake(hin),
      granted_by_info: me,
      relationship: body.relationship ?? "",
      powers: body.powers ?? [],
      duration_days: Number(body.duration_days ?? 30),
      status: "pending",
      created_at: new Date().toISOString(),
      accepted_at: null,
      ends_at: null,
    };
    state.given = [grant, ...state.given];
    return HttpResponse.json(grant, { status: 201 });
  }),

  http.post(api("/api/patients/proxies/:sqid/:action"), ({ params }) => {
    const grant = findGrant(String(params.sqid));
    if (!grant) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    const action = String(params.action);
    if (action === "accept") {
      grant.status = "accepted";
      grant.accepted_at = new Date().toISOString();
      grant.ends_at = new Date(Date.now() + grant.duration_days * DAY).toISOString();
    } else if (action === "decline") {
      grant.status = "declined";
    } else if (action === "end" || action === "leave") {
      if (action === "leave" && grant.status === "pending") {
        return HttpResponse.json(
          { detail: "This grant is still waiting for your answer. Decline it instead." },
          { status: 400 },
        );
      }
      grant.status = "ended";
      grant.ends_at = new Date().toISOString();
    } else {
      return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    }
    if (grant.sqid === "grant-seun") parentGrant.save(grant);
    return HttpResponse.json(grant);
  }),

  // TODO(api): pending data (src/features/patient/api/pending-family.ts).
  http.get(api("/api/pending/patient/family/dependants"), () =>
    HttpResponse.json(
      state.extras.map((extra) => ({
        ...extra,
        hasOwnLogin: ownLogins.read().includes(extra.hin),
      })),
    ),
  ),
  http.get(api("/api/pending/patient/family/former-dependants"), () =>
    HttpResponse.json(
      (isParent() ? state.formerDependants : []).map((person) => ({
        hin: person.hin,
        name: `${person.firstname} ${person.lastname}`,
        dob: person.dob,
        photoUrl: null,
        accessEndedAt: parentAccessEndedAt(),
      })),
    ),
  ),
  http.post(api("/api/pending/patient/family/former-dependants/:hin/remove"), ({ params }) => {
    state.formerDependants = state.formerDependants.filter(({ hin }) => hin !== params.hin);
    return HttpResponse.json({ detail: "Removed." });
  }),

  // A dependant's own login. The guardian invites them to one contact of their own…
  http.post(api("/api/auth/signup/upgrade"), async ({ request }) => {
    const body = (await request.json()) as { dependant?: string; email?: string; phone?: string };
    const dependant = state.dependants.find(({ hin }) => hin === body.dependant);
    if (!dependant) {
      return HttpResponse.json({ dependant: ["Not one of your dependants."] }, { status: 400 });
    }
    const contact = oneSignupContact(body);
    if (contact instanceof Response) return contact;
    const refused = tooSoon(contact);
    if (refused) return refused;
    upgrades.save({ ...upgrades.read(), [contact]: dependant.hin });
    return HttpResponse.json({ detail: "We sent a code.", destination: maskContact(contact) });
  }),

  // …and, with the code's token, they choose a password. Answers like login. TODO(api): only the
  // demo checks the date of birth, keeps the guardian's access and goes home without a NIN.
  http.post(api("/api/auth/signup/upgrade/complete"), async ({ request }) => {
    const body = (await request.json()) as { signup_token?: string; dob?: string };
    const hin = body.signup_token?.replace("upgrade-", "");
    const dependant = state.dependants.find((each) => each.hin === hin);
    if (!dependant) {
      return HttpResponse.json({ signup_token: ["This code has expired."] }, { status: 400 });
    }
    if (body.dob && body.dob !== dependant.dob) {
      return HttpResponse.json(
        { dob: ["This doesn’t match the date of birth on your record."] },
        { status: 400 },
      );
    }
    ownLogins.save([...ownLogins.read(), dependant.hin]);
    const data = {
      hin: dependant.hin,
      firstname: dependant.firstname,
      lastname: dependant.lastname,
      email: "",
      next_step: null,
      acting_as: [{ type: "self" }],
    };
    saveMockSession(data);
    return HttpResponse.json(data);
  }),

  http.patch(api("/api/patients/proxies/:sqid/update"), async ({ params, request }) => {
    const grant = findGrant(String(params.sqid));
    if (!grant) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    if (grant.status !== "pending" && grant.status !== "accepted") {
      return HttpResponse.json(
        { detail: "This grant has ended, expired or been declined." },
        { status: 400 },
      );
    }
    const body = (await request.json()) as { powers?: unknown; duration_days?: unknown };
    if (Array.isArray(body.powers)) grant.powers = body.powers.map(String);
    if (typeof body.duration_days === "number") {
      if (grant.accepted_at) {
        const ends = new Date(grant.accepted_at).getTime() + body.duration_days * DAY;
        if (ends <= Date.now()) {
          return HttpResponse.json(
            {
              duration_days: [
                "This length would end the grant in the past. End the grant instead.",
              ],
            },
            { status: 400 },
          );
        }
        grant.ends_at = new Date(ends).toISOString();
      }
      grant.duration_days = body.duration_days;
    }
    if (grant.sqid === "grant-seun") parentGrant.save(grant);
    return HttpResponse.json(grant);
  }),
];
