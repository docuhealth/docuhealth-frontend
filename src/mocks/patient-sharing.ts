import { demoScans } from "@/mocks/demo-scan";
import { storedFile } from "@/mocks/stored-file";
import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const pending = (path: string) => api(`/api/pending/patient/sharing${path}`);

// Record sharing and the access history (the proxy, results and sharing handoff, 20 Dec), both
// sides: the patient's shares, codes and history, and a staff member accepting a share and
// reading it. As in the designs: one running share (Dr. John Doe at Garki Hospital, accepted),
// one waiting to be accepted (Dr. Adaeze Okafor), one that expired (Dr. Bisi Adeyemi) and one the
// patient stopped (Dr. Emeka Obi), with their history. The one-time code is always 123456; a
// confirmed share's access code is shown in the reply (any staff member can then accept it on
// the mock server). Changes live in memory until the page reloads.
// TODO(api): the facilities with access, revoked access and part counts are still pending data.

const CODE = "123456";
const DAY = 86_400_000;

const daysFrom = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};
const at = (days: number, hour: number, minute = 0) => {
  const date = new Date(daysFrom(days, hour));
  date.setMinutes(minute);
  return date.toISOString();
};

const page = <T>(results: T[]) =>
  HttpResponse.json({ count: results.length, next: null, previous: null, results });
const notFound = (model = "RecordShare") =>
  HttpResponse.json({ detail: `No ${model} matches the given query.` }, { status: 404 });

const patient = {
  hin: "5519000000117",
  firstname: "Chinonso",
  lastname: "Okafor",
  gender: "female",
  dob: "1992-06-14",
};

type Facility = { sqid: string; name: string; email: string | null; type: string };
const garki: Facility = {
  sqid: "hosp-garki",
  name: "Garki Hospital",
  email: null,
  type: "hospital",
};
const abc: Facility = { sqid: "hosp-abc", name: "ABC Hospital", email: null, type: "hospital" };
const luth: Facility = { sqid: "hosp-luth", name: "LUTH", email: null, type: "hospital" };
const reddington: Facility = {
  sqid: "hosp-red",
  name: "Reddington Hospital",
  email: null,
  type: "hospital",
};

type Staff = {
  sqid: string;
  firstname: string;
  lastname: string;
  role: string;
  specialization: string;
};
const staffAt: Record<string, Staff[]> = {
  [abc.sqid]: [
    {
      sqid: "doc-okafor",
      firstname: "Adaeze",
      lastname: "Okafor",
      role: "doctor",
      specialization: "Internal medicine",
    },
    {
      sqid: "doc-isaac",
      firstname: "Isaac",
      lastname: "Adeyemi",
      role: "doctor",
      specialization: "",
    },
    { sqid: "doc-obi", firstname: "Emeka", lastname: "Obi", role: "doctor", specialization: "" },
    { sqid: "nurse-ade", firstname: "Funmi", lastname: "Ade", role: "nurse", specialization: "" },
  ],
  [garki.sqid]: [
    {
      sqid: "doc-doe",
      firstname: "John",
      lastname: "Doe",
      role: "doctor",
      specialization: "Cardiology",
    },
  ],
  [luth.sqid]: [
    {
      sqid: "doc-bisi",
      firstname: "Bisi",
      lastname: "Adeyemi",
      role: "doctor",
      specialization: "",
    },
  ],
  [reddington.sqid]: [
    {
      sqid: "lab-nwosu",
      firstname: "Ngozi",
      lastname: "Nwosu",
      role: "lab_scientist",
      specialization: "",
    },
  ],
};
const allStaff = Object.entries(staffAt).flatMap(([facility, staff]) =>
  staff.map((member) => ({ member, facility })),
);
const facilityOf = (sqid: string) =>
  [garki, abc, luth, reddington].find((facility) => facility.sqid === sqid) ?? abc;

type Share = {
  sqid: string;
  facility_info: Facility;
  staff_info: Staff;
  kinds: string[];
  reason: string;
  status: "active" | "expired" | "stopped";
  starts_at: string;
  ends_at: string;
  stopped_at: string | null;
  shared_by_info: typeof patient;
  accepted_at: string | null;
  last_viewed_at: string | null;
};

const staff = (sqid: string) => allStaff.find(({ member }) => member.sqid === sqid)!.member;

const shares: Share[] = [
  {
    sqid: "share-1",
    facility_info: garki,
    staff_info: staff("doc-doe"),
    kinds: ["lab_results", "medications", "visit_summaries"],
    reason: "Second opinion",
    status: "active",
    starts_at: at(-3, 18, 12),
    ends_at: daysFrom(27),
    stopped_at: null,
    shared_by_info: patient,
    accepted_at: at(-3, 19, 0),
    last_viewed_at: at(-2, 8, 40),
  },
  {
    sqid: "share-5",
    facility_info: abc,
    staff_info: staff("doc-okafor"),
    kinds: ["lab_results", "radiology_reports"],
    reason: "",
    status: "active",
    starts_at: at(-1, 9, 0),
    ends_at: daysFrom(59),
    stopped_at: null,
    shared_by_info: patient,
    accepted_at: null,
    last_viewed_at: null,
  },
  {
    sqid: "share-2",
    facility_info: luth,
    staff_info: staff("doc-bisi"),
    kinds: ["lab_results", "medications"],
    reason: "Referral",
    status: "expired",
    starts_at: at(-183, 10, 20),
    ends_at: daysFrom(-153),
    stopped_at: null,
    shared_by_info: patient,
    accepted_at: at(-183, 12, 0),
    last_viewed_at: at(-170, 15, 5),
  },
  {
    sqid: "share-4",
    facility_info: abc,
    staff_info: staff("doc-obi"),
    kinds: ["visit_summaries", "medications"],
    reason: "",
    status: "stopped",
    starts_at: at(-280, 14, 0),
    ends_at: daysFrom(-190),
    stopped_at: at(-274, 16, 45),
    shared_by_info: patient,
    accepted_at: null,
    last_viewed_at: null,
  },
];

type Entry = {
  sqid: string;
  action: string;
  via_share: boolean;
  staff_info: Staff | null;
  actor_info: typeof patient | null;
  facility_info: Facility | null;
  share_sqid: string | null;
  share_reason: string | null;
  /** What was read through a share; null otherwise. */
  kind: string | null;
  created_at: string;
};
let entryId = 0;
const entry = (
  share: Share | null,
  action: string,
  createdAt: string,
  fields: Partial<Entry> = {},
): Entry => ({
  sqid: `access-${++entryId}`,
  action,
  via_share: !!share,
  staff_info:
    action.startsWith("share_") && action !== "share_accepted" ? null : (share?.staff_info ?? null),
  actor_info: action.startsWith("share_") && action !== "share_accepted" ? patient : null,
  facility_info: share?.facility_info ?? null,
  share_sqid: share?.sqid ?? null,
  share_reason: share ? share.reason : null,
  kind: share && action === "record_viewed" ? "lab_results" : null,
  created_at: createdAt,
  ...fields,
});
const [running, waiting, expired, stoppedShare] = shares as [Share, Share, Share, Share];
const nurseUdo: Staff = {
  sqid: "staff-nurse",
  firstname: "Grace",
  lastname: "Udo",
  role: "nurse",
  specialization: "",
};
const abcFacility: Facility = {
  sqid: "hosp-abc",
  name: "ABC Hospital",
  email: null,
  type: "hospital",
};
const history: Entry[] = [
  entry(running, "record_viewed", at(-2, 8, 40)),
  // The hospital's own nurse opened the record, and read a chat: no share.
  entry(null, "record_viewed", at(-1, 10, 25), {
    staff_info: nurseUdo,
    facility_info: abcFacility,
  }),
  entry(null, "conversation_viewed", at(-1, 10, 30), {
    staff_info: nurseUdo,
    facility_info: abcFacility,
  }),
  entry(running, "share_accepted", at(-3, 19, 0)),
  entry(running, "share_created", at(-3, 18, 12)),
  entry(waiting, "share_created", at(-1, 9, 0)),
  entry(null, "record_dispensed", at(-20, 11, 15), {
    staff_info: {
      sqid: "pharm-eze",
      firstname: "Kemi",
      lastname: "Eze",
      role: "pharmacist",
      specialization: "",
    },
    facility_info: { sqid: "pharm-abc", name: "ABC Pharmacy", email: null, type: "pharmacy" },
  }),
  entry(expired, "record_viewed", at(-170, 15, 5)),
  entry(stoppedShare, "share_stopped", at(-274, 16, 45)),
].sort((a, b) => b.created_at.localeCompare(a.created_at));

/** One line of the access history, as a report about it carries it. */
export const accessEntry = (sqid: string) => history.find((each) => each.sqid === sqid) ?? null;

const kinds = [
  { code: "lab_results", label: "Lab results" },
  { code: "radiology_reports", label: "Radiology reports" },
  { code: "medications", label: "Medications" },
  { code: "visit_summaries", label: "Visit summaries" },
];

const partCounts = [
  { part: "lab_results", count: 12 },
  { part: "medications", count: 3 },
  { part: "allergies", count: 1 },
  { part: "radiology", count: 2 },
  { part: "visit_summaries", count: 4 },
  { part: "immunizations", count: 6 },
  { part: "documents", count: 2 },
];

const facilities = [
  {
    id: "abc",
    name: "ABC Hospital",
    area: "Ikeja",
    photoUrl: null,
    treatingSince: "2019-03-12",
    lastVisitAt: daysFrom(-12),
    hasAccess: true,
  },
  {
    id: "reddington",
    name: "Reddington Hospital",
    area: null,
    photoUrl: null,
    treatingSince: "2026-01-20",
    lastVisitAt: daysFrom(-30),
    hasAccess: true,
  },
  {
    id: "luth",
    name: "LUTH",
    area: "Idi-Araba",
    photoUrl: null,
    treatingSince: null,
    lastVisitAt: daysFrom(-170),
    hasAccess: false,
  },
];

const revoked = [
  { id: "st-nicholas", name: "St. Nicholas Hospital", photoUrl: null, revokedAt: daysFrom(-109) },
];

/** Shares waiting for their one-time code, and when that code was sent. */
const confirming = new Map<string, Share>();
/** Access codes given out, by share. */
const accessCodes = new Map<string, string>();

const codeSent = (share: Share) =>
  HttpResponse.json(
    {
      sqid: share.sqid,
      destination: "+234••••••4821",
      verify_phone_suggested: false,
      code_expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    },
    { status: 201 },
  );

const newAccessCode = () => {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join(
    "",
  );
};

const badRequest = (body: Record<string, unknown>) =>
  HttpResponse.json(body as Record<string, string>, { status: 400 });
const LENGTHS = [30, 60, 90, 365];
const statusOf = (share: Share) =>
  share.status === "active" && new Date(share.ends_at).getTime() <= Date.now()
    ? "expired"
    : share.status;
const live = (share: Share) => ({ ...share, status: statusOf(share) });
const mineOf = (sqid: unknown) => shares.find((each) => each.sqid === sqid);

/** The demo staff member reading shares: whoever is signed in reads every accepted share. */
const received = () => shares.filter((share) => statusOf(share) === "active" && share.accepted_at);

const recordsOf: Record<string, () => unknown[]> = {
  lab_results: () => [
    {
      sqid: "shared-lab-1",
      record_type: "lab_test_result",
      created_at: at(-12, 14, 5),
      hospital_info: abc,
      record: {
        sqid: "lr-1",
        created_at: at(-12, 14, 5),
        item: "item-fbc",
        parameters_info: [
          {
            parameter_info: {
              sqid: "p-hb",
              name: "Haemoglobin",
              unit: "g/dL",
              loinc_code: "718-7",
              ref_low: 12,
              ref_high: 16,
              ref_text: "",
              order: 1,
            },
            value: "11.2",
          },
          {
            parameter_info: {
              sqid: "p-wbc",
              name: "White cell count",
              unit: "10^9/L",
              loinc_code: null,
              ref_low: 4,
              ref_high: 11,
              ref_text: "",
              order: 2,
            },
            value: "6.4",
          },
        ],
        comments: null,
        interpretation: "Mild anaemia; otherwise normal.",
        clinical_correlation: null,
        submitted_by_info: staff("lab-nwosu"),
        status: "accepted",
      },
    },
  ],
  radiology_reports: () => [
    {
      sqid: "shared-scan-1",
      record_type: "scan_result",
      created_at: at(-30, 10, 5),
      hospital_info: abc,
      record: {
        sqid: "sr-1",
        clinical_indication: "Chest pain",
        findings: ["Normal heart size", "Clear lung fields"],
        impression: ["No acute findings"],
        recommendation: ["Clinical correlation"],
        extra_comment: null,
        reporter_name: "Dr. Kemi Ade",
        reporter_specialty: "Radiology",
        reported_at: at(-30, 10, 0),
        status: "approved",
        rejection_reason: null,
        created_at: at(-30, 10, 5),
        attachments: [...demoScans(2, "Chest X-ray"), storedFile("pdf")],
      },
    },
  ],
  medications: () => [
    {
      sqid: "shared-drug-1",
      record_type: "drug_record",
      created_at: at(-12, 14, 10),
      hospital_info: abc,
      record: {
        sqid: "dr-1",
        name: "Amlodipine",
        strength: "5 mg",
        route: "oral",
        dose_form: "tablet",
        quantity: 1,
        unit: "tablet",
        frequency: "od",
        duration: { value: 30, rate: "days" },
        allergies: [],
        rxnorm: null,
        status: "ongoing",
        created_at: at(-12, 14, 10),
      },
    },
  ],
  visit_summaries: () => [
    {
      sqid: "shared-note-1",
      record_type: "soap_note",
      created_at: at(-12, 13, 50),
      hospital_info: abc,
      record: {
        sqid: "sn-1",
        created_at: at(-12, 13, 50),
        staff_info: staff("doc-okafor"),
        hospital_info: abc,
        chief_complaint: "Chest pain on exertion",
        history_of_complain: "Two weeks of tightness when climbing stairs.",
        past_med_history: null,
        family_history: null,
        social_history: null,
        other_history: null,
        review: null,
        general_exam: [],
        systemic_exam: [],
        drug_history_allergies: [],
        primary_diagnosis: "Stable angina",
        differential_diagnosis: null,
        problems_list: [],
        treatment_plan: ["Start amlodipine 5 mg daily"],
        care_instructions: ["Avoid heavy exertion until review"],
        patient_education: null,
      },
    },
    {
      sqid: "shared-discharge-1",
      record_type: "doctor_discharge_form",
      created_at: at(-40, 16, 0),
      hospital_info: abc,
      record: {
        sqid: "df-1",
        follow_up_clinic: "Cardiology clinic",
        follow_up_date: daysFrom(5).slice(0, 10),
        follow_up_time: "10:00:00",
        follow_up_instructions: "Bring your medicines",
        discharged_by_info: staff("doc-okafor"),
        created_at: at(-40, 16, 0),
      },
    },
  ],
};

export const patientSharingHandlers = [
  // The patient's side.
  http.get(api("/api/patients/shares/staff"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const facility = params.get("facility");
    if (!facility) return badRequest({ facility: "Give the facility's sqid." });
    const search = (params.get("search") ?? "").toLowerCase();
    const people = (staffAt[facility] ?? []).filter((member) =>
      `${member.firstname} ${member.lastname} ${member.specialization}`
        .toLowerCase()
        .includes(search),
    );
    return page(people.toSorted((a, b) => a.firstname.localeCompare(b.firstname)));
  }),
  http.get(api("/api/patients/shares/mine/kinds"), () => HttpResponse.json(kinds)),
  http.get(api("/api/patients/shares/mine/summary"), () => {
    const counts = { active: 0, expired: 0, stopped: 0 };
    for (const share of shares) counts[statusOf(share)]++;
    const viewed = shares.flatMap((share) => (share.last_viewed_at ? [share.last_viewed_at] : []));
    return HttpResponse.json({
      ...counts,
      last_accessed_at: viewed.toSorted().at(-1) ?? null,
    });
  }),
  http.get(api("/api/patients/shares/mine"), ({ request }) => {
    const status = new URL(request.url).searchParams.get("status");
    if (status && !["active", "expired", "stopped"].includes(status)) {
      return badRequest({ status: `Unknown status: ${status}.` });
    }
    return page(shares.map(live).filter((share) => !status || share.status === status));
  }),
  http.get(api("/api/patients/shares/mine/:sqid"), ({ params }) => {
    const share = mineOf(params.sqid);
    return share ? HttpResponse.json(live(share)) : notFound();
  }),
  http.post(api("/api/patients/shares/mine"), async ({ request }) => {
    const body = (await request.json()) as {
      staff?: string;
      kinds?: string[];
      duration_days?: number;
      reason?: string;
    };
    const found = allStaff.find(({ member }) => member.sqid === body.staff);
    if (!found) return badRequest({ staff: ["No staff member found."] });
    if (!body.kinds?.length) return badRequest({ kinds: ["This list may not be empty."] });
    if (!LENGTHS.includes(body.duration_days ?? 0)) {
      return badRequest({ duration_days: [`"${body.duration_days}" is not a valid choice.`] });
    }
    if (
      shares.some((share) => share.staff_info.sqid === body.staff && statusOf(share) === "active")
    ) {
      return badRequest({
        staff: [
          "You already share your record with this staff member. Change or stop that share instead.",
        ],
      });
    }
    const now = new Date();
    const share: Share = {
      sqid: `share-${Date.now()}`,
      facility_info: facilityOf(found.facility),
      staff_info: found.member,
      kinds: [...new Set(body.kinds)],
      reason: body.reason ?? "",
      status: "active",
      starts_at: now.toISOString(),
      ends_at: new Date(now.getTime() + (body.duration_days ?? 30) * DAY).toISOString(),
      stopped_at: null,
      shared_by_info: patient,
      accepted_at: null,
      last_viewed_at: null,
    };
    // One share confirms at a time: starting again changes the waiting one.
    confirming.clear();
    confirming.set(share.sqid, share);
    return codeSent(share);
  }),
  http.post(api("/api/patients/shares/mine/:sqid/resend-code"), ({ params }) => {
    const share = confirming.get(String(params.sqid));
    return share ? codeSent(share) : notFound();
  }),
  http.post(api("/api/patients/shares/mine/:sqid/confirm"), async ({ params, request }) => {
    const share = confirming.get(String(params.sqid));
    if (!share) return notFound();
    const { code } = (await request.json()) as { code?: string };
    if (!code) return badRequest({ code: ["This field is required."] });
    if (code !== CODE) return badRequest({ code: ["Invalid code."] });
    confirming.delete(share.sqid);
    const now = new Date();
    const days = (new Date(share.ends_at).getTime() - new Date(share.starts_at).getTime()) / DAY;
    share.starts_at = now.toISOString();
    share.ends_at = new Date(now.getTime() + days * DAY).toISOString();
    shares.unshift(share);
    history.unshift(entry(share, "share_created", share.starts_at));
    const accessCode = newAccessCode();
    accessCodes.set(share.sqid, accessCode);
    return HttpResponse.json({ ...live(share), access_code: accessCode });
  }),
  http.patch(api("/api/patients/shares/mine/:sqid"), async ({ params, request }) => {
    const share = mineOf(params.sqid);
    if (!share) return notFound();
    if (statusOf(share) !== "active")
      return badRequest({ detail: "This share has already ended." });
    const body = (await request.json()) as { kinds?: string[]; duration_days?: number };
    if (!body.kinds && !body.duration_days) {
      return badRequest({ non_field_errors: ["Send `kinds`, `duration_days` or both."] });
    }
    if (body.kinds && !body.kinds.length) {
      return badRequest({ kinds: ["To share nothing, stop sharing instead."] });
    }
    if (body.duration_days) {
      const ends = new Date(share.starts_at).getTime() + body.duration_days * DAY;
      if (ends <= Date.now()) {
        return badRequest({
          duration_days: ["This share would already have ended. Stop sharing instead."],
        });
      }
      share.ends_at = new Date(ends).toISOString();
    }
    if (body.kinds) share.kinds = [...new Set(body.kinds)];
    history.unshift(entry(share, "share_changed", new Date().toISOString()));
    return HttpResponse.json(live(share));
  }),
  http.post(api("/api/patients/shares/mine/:sqid/stop"), ({ params }) => {
    const share = mineOf(params.sqid);
    if (!share) return notFound();
    if (statusOf(share) !== "active")
      return badRequest({ detail: "This share has already ended." });
    share.status = "stopped";
    share.stopped_at = new Date().toISOString();
    history.unshift(entry(share, "share_stopped", share.stopped_at));
    return HttpResponse.json(live(share));
  }),
  http.get(api("/api/audits/access-history/mine"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const action = params.get("action");
    const facility = params.get("facility");
    return page(
      history.filter(
        (each) =>
          (!action || each.action === action) &&
          (!facility || each.facility_info?.sqid === facility),
      ),
    );
  }),

  // The staff side.
  http.post(api("/api/patients/shares/accept"), async ({ request }) => {
    const { code } = (await request.json()) as { code?: string };
    if (!code) return badRequest({ code: ["This field is required."] });
    const wanted = code.replace(/[^a-z0-9]/gi, "").toUpperCase();
    const share = shares.find(
      (each) =>
        accessCodes.get(each.sqid) === wanted && statusOf(each) === "active" && !each.accepted_at,
    );
    if (!share) return badRequest({ detail: "This access code is not valid." });
    share.accepted_at = new Date().toISOString();
    history.unshift(entry(share, "share_accepted", share.accepted_at));
    return HttpResponse.json(receivedOf(share));
  }),
  http.get(api("/api/patients/shares/received"), () => page(received().map(receivedOf))),
  http.get(api("/api/records/shared/:sqid"), ({ params, request }) => {
    const kind = new URL(request.url).searchParams.get("kind") ?? "";
    if (!recordsOf[kind]) {
      return badRequest({
        kind: "Give one of: lab_results, radiology_reports, medications, visit_summaries.",
      });
    }
    const share = received().find((each) => each.sqid === params.sqid);
    if (!share || !share.kinds.includes(kind)) {
      return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    }
    share.last_viewed_at = new Date().toISOString();
    history.unshift(entry(share, "record_viewed", share.last_viewed_at));
    return page(recordsOf[kind]());
  }),

  // TODO(api): pending data (src/features/patient/api/pending-sharing.ts).
  http.get(pending("/facilities"), () => HttpResponse.json(facilities)),
  http.get(pending("/parts"), () => HttpResponse.json(partCounts)),
  http.get(pending("/revoked"), () => HttpResponse.json(revoked)),
  http.post(pending("/facilities/:id"), async ({ params, request }) => {
    const facility = facilities.find((each) => each.id === params.id);
    if (!facility) return HttpResponse.json({ message: "Facility not found." }, { status: 404 });
    const { hasAccess } = (await request.json()) as { hasAccess: boolean };
    facility.hasAccess = hasAccess;
    const index = revoked.findIndex((each) => each.id === facility.id);
    if (index >= 0) revoked.splice(index, 1);
    if (!hasAccess) {
      const name = [facility.name, facility.area].filter(Boolean).join(", ");
      revoked.unshift({
        id: facility.id,
        name,
        photoUrl: null,
        revokedAt: new Date().toISOString(),
      });
    }
    return HttpResponse.json(facility);
  }),
];

function receivedOf(share: Share) {
  return {
    sqid: share.sqid,
    patient_info: patient,
    kinds: share.kinds,
    ends_at: share.ends_at,
    reason: share.reason,
  };
}
