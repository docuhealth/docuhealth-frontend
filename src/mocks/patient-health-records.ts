import { HttpResponse, http } from "msw";
import { mockStaffRole } from "@/mocks/auth";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

// The patient's health records on the mock server (05b handoff): allergies, blood group,
// genotype, conditions, the health summary, uploaded documents and care plans, shaped as the API
// sends them. Uploads and deletes change the in-memory lists until the page reloads.

const daysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};
const dayOnly = (days: number) => daysAgo(days).slice(0, 10);

const abc = { name: "ABC Hospital", email: null, sqid: "fac-abc", type: "hospital" };
const luth = {
  name: "Lagos University Teaching Hospital",
  email: null,
  sqid: "fac-luth",
  type: "hospital",
};

const row = (fields: {
  sqid: string;
  verification_status?: string;
  report_source?: "patient" | "clinical_authority";
  facility_info?: typeof abc | null;
  created_at: string;
}) => ({
  verification_status: "confirmed",
  report_source: "clinical_authority" as const,
  facility_info: abc,
  verified_at: fields.created_at,
  can_edit: fields.report_source === "patient" && fields.verification_status !== "confirmed",
  ...fields,
});

const allergy = (fields: Record<string, unknown> & { sqid: string; created_at: string }) => ({
  ...row(fields),
  code: "",
  code_system: "",
  reaction: "",
  severity: "",
  clinical_status: "active",
  onset_date: null,
  notes: "",
  ...fields,
});

const allergies = [
  allergy({
    sqid: "allergy-peanuts",
    allergen: "Peanuts",
    category: "food",
    reaction: "Swelling, trouble breathing",
    severity: "severe",
    notes: "Carry your adrenaline pen at all times.",
    created_at: daysAgo(40),
  }),
  allergy({
    sqid: "allergy-penicillin",
    allergen: "Penicillin",
    category: "medication",
    reaction: "Hives (urticaria)",
    severity: "moderate",
    onset_date: dayOnly(640),
    notes: "Rash appeared 2 days after starting amoxicillin for a throat infection.",
    facility_info: luth,
    created_at: daysAgo(620),
  }),
  allergy({
    sqid: "allergy-latex",
    allergen: "Latex",
    category: "environment",
    reaction: "Skin rash",
    severity: "mild",
    verification_status: "unconfirmed",
    report_source: "patient",
    facility_info: null,
    created_at: daysAgo(300),
  }),
  allergy({
    sqid: "allergy-shellfish",
    allergen: "Shellfish",
    category: "food",
    reaction: "Itching",
    severity: "mild",
    verification_status: "refuted",
    created_at: daysAgo(900),
  }),
];

const bloodGroups = [
  {
    ...row({ sqid: "bg-2", created_at: daysAgo(30) }),
    blood_group: "O",
    rhesus: "positive",
    display: "O+",
  },
  {
    ...row({
      sqid: "bg-1",
      verification_status: "unconfirmed",
      report_source: "patient",
      facility_info: null,
      created_at: daysAgo(400),
    }),
    blood_group: "O",
    rhesus: "positive",
    display: "O+",
  },
];

const genotypes = [
  {
    ...row({ sqid: "gt-1", verification_status: "unconfirmed", created_at: daysAgo(60) }),
    genotype: "AA",
    test_source: "Haemoglobin electrophoresis",
  },
];

const condition = (fields: Record<string, unknown> & { sqid: string; created_at: string }) => ({
  ...row(fields),
  severity: "",
  body_site: "",
  notes: "",
  clinical_status: "active",
  onset_date: null,
  abatement_date: null,
  ...fields,
});

const conditions = [
  condition({
    sqid: "condition-hypertension",
    name: "Hypertension",
    severity: "moderate",
    onset_date: dayOnly(400),
    notes: "Check your blood pressure at home twice a week.",
    created_at: daysAgo(400),
  }),
  condition({
    sqid: "condition-asthma",
    name: "Asthma",
    severity: "mild",
    verification_status: "unconfirmed",
    report_source: "patient",
    facility_info: null,
    created_at: daysAgo(90),
  }),
  condition({
    sqid: "condition-malaria",
    name: "Malaria",
    clinical_status: "resolved",
    onset_date: dayOnly(200),
    abatement_date: dayOnly(190),
    facility_info: luth,
    created_at: daysAgo(200),
  }),
];

const isPast = (item: (typeof conditions)[number]) =>
  item.verification_status === "refuted" ||
  item.clinical_status === "resolved" ||
  item.clinical_status === "remission";

const documents = [
  {
    sqid: "doc-insurance-card",
    title: "Insurance card",
    url: "https://example.com/insurance-card.pdf",
    content_type: "application/pdf",
    size: 1_200_000,
    uploaded_by_name: "Chinonso Eze",
    uploaded_by_you: true,
    created_at: daysAgo(88, 18),
  },
  {
    sqid: "doc-old-results",
    title: "Old lab results",
    url: "https://example.com/old-lab-results.jpg",
    content_type: "image/jpeg",
    size: 850_000,
    uploaded_by_name: "Chinonso Eze",
    uploaded_by_you: true,
    created_at: daysAgo(200, 20),
  },
];

const carePlans = [
  {
    sqid: "plan-bp",
    name: "Blood pressure plan",
    status: "active",
    started_at: daysAgo(60),
    ended_at: null,
    hospital_info: abc,
    problems: [
      {
        sqid: "problem-bp",
        description: "High blood pressure",
        status: "active",
        goals: [
          {
            sqid: "goal-bp",
            description: "Bring blood pressure down",
            target: "Under 130/80 mmHg",
            timeframe: "3 months",
            status: "improving",
            last_evaluated_at: daysAgo(5),
          },
        ],
        interventions: [
          {
            sqid: "int-amlodipine",
            description: "Take amlodipine 5 mg",
            frequency: "od",
            status: "in_progress",
          },
          {
            sqid: "int-bp-check",
            description: "Check blood pressure at home",
            frequency: "weekly",
            status: "in_progress",
          },
        ],
      },
    ],
  },
  {
    sqid: "plan-malaria",
    name: "Malaria recovery",
    status: "completed",
    started_at: daysAgo(200),
    ended_at: daysAgo(185),
    hospital_info: luth,
    problems: [
      {
        sqid: "problem-fever",
        description: "Fever and weakness",
        status: "resolved",
        goals: [
          {
            sqid: "goal-fever",
            description: "No fever for 3 days",
            target: "Temperature under 37.5 °C",
            timeframe: "1 week",
            status: "met",
            last_evaluated_at: daysAgo(186),
          },
        ],
        interventions: [
          {
            sqid: "int-act",
            description: "Finish the antimalarial course",
            frequency: "bd",
            status: "completed",
          },
        ],
      },
    ],
  },
];

const doctor = { sqid: "staff-1", firstname: "Raphael", lastname: "Jonnas", role: "doctor" };
const nurse = { sqid: "staff-3", firstname: "Heritech", lastname: "Riel", role: "nurse" };

type StaffRow = Record<string, unknown> & { sqid: string; verification_status: string };

/** The rows staff read and write, by kind: the demo patient's own, for every patient. */
const staffRows: Record<string, StaffRow[]> = {
  allergies: allergies as StaffRow[],
  conditions: conditions as StaffRow[],
  "blood-groups": bloodGroups as StaffRow[],
  genotypes: genotypes as StaffRow[],
};

/** What a staff write is missing or not allowed, as the API's 400 or 403. */
function staffRefusal(body: Record<string, unknown>) {
  if (!body.admission && !body.check_in) {
    return HttpResponse.json(
      { detail: "Send the admission or check-in this is recorded in." },
      { status: 400 },
    );
  }
  return null;
}

const page = (items: unknown[]) =>
  HttpResponse.json({ count: items.length, next: null, previous: null, results: items });

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });

/** Newest confirmed, else newest unconfirmed; null with none (refuted rows never count). */
function current<T extends { verification_status: string; created_at: string }>(rows: T[]) {
  const live = rows.filter((each) => each.verification_status !== "refuted");
  return live.find((each) => each.verification_status === "confirmed") ?? live[0] ?? null;
}

let uploads = 0;

export const patientHealthRecordHandlers = [
  // The doctor's diagnosis: it confirms the condition named, or adds a confirmed one.
  http.post(api("/api/records/encounter-diagnoses"), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const refused = staffRefusal(body);
    if (refused) return refused;
    if (!body.name) {
      return HttpResponse.json({ name: ["This field is required."] }, { status: 400 });
    }
    const at = new Date().toISOString();
    const rows = staffRows.conditions!;
    let found = body.condition ? rows.find((item) => item.sqid === body.condition) : undefined;
    if (body.condition && !found) {
      return HttpResponse.json({ condition: ["Not on this patient's list."] }, { status: 400 });
    }
    if (found) {
      Object.assign(found, { verification_status: "confirmed", verified_at: at });
    } else {
      found = {
        ...row({ sqid: `conditions-${Date.now()}`, created_at: at }),
        recorded_by_info: doctor,
        can_edit: false,
        name: body.name,
        severity: body.severity ?? "",
        body_site: body.body_site ?? "",
        notes: body.notes ?? "",
        clinical_status: "active",
        onset_date: null,
        abatement_date: null,
      };
      rows.push(found);
    }
    return HttpResponse.json(
      {
        sqid: `diagnosis-${Date.now()}`,
        created_at: at,
        name: body.name,
        code: "",
        code_system: "",
        severity: body.severity ?? "",
        body_site: body.body_site ?? "",
        notes: body.notes ?? "",
        staff_info: doctor,
        condition_info: {
          sqid: found.sqid,
          name: found.name,
          clinical_status: found.clinical_status,
          verification_status: "confirmed",
        },
      },
      { status: 201 },
    );
  }),
  // The nurse's and doctor's reads and writes during a visit.
  http.get(api("/api/patients/:hin/:kind"), ({ params, request }) => {
    const rows = staffRows[String(params.kind)];
    if (!rows || params.hin === "health-summary") return undefined;
    const url = new URL(request.url);
    if (!url.searchParams.get("admission") && !url.searchParams.get("check_in")) {
      return HttpResponse.json(
        { detail: "Send the admission or check-in you're reading in." },
        { status: 400 },
      );
    }
    return page([...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))));
  }),
  http.post(api("/api/patients/:hin/:kind"), async ({ params, request }) => {
    const rows = staffRows[String(params.kind)];
    if (!rows) return undefined;
    const body = (await request.json()) as Record<string, unknown>;
    const refused = staffRefusal(body);
    if (refused) return refused;
    const byDoctor = mockStaffRole() === "doctor";
    const at = new Date().toISOString();
    const { admission: _admission, check_in: _checkIn, ...fields } = body;
    const made: StaffRow = {
      ...row({
        sqid: `${String(params.kind)}-${Date.now()}`,
        verification_status: byDoctor ? "confirmed" : "unconfirmed",
        created_at: at,
      }),
      verified_at: byDoctor ? at : null,
      can_edit: false,
      recorded_by_info: byDoctor ? doctor : nurse,
      code: "",
      code_system: "",
      reaction: "",
      severity: "",
      notes: "",
      body_site: "",
      clinical_status: "active",
      onset_date: null,
      abatement_date: null,
      ...fields,
      ...(params.kind === "blood-groups"
        ? { display: `${String(fields.blood_group)}${fields.rhesus === "negative" ? "−" : "+"}` }
        : {}),
    };
    rows.push(made);
    return HttpResponse.json(made, { status: 201 });
  }),
  http.patch(api("/api/patients/:hin/:kind/:sqid"), async ({ params, request }) => {
    const found = staffRows[String(params.kind)]?.find((item) => item.sqid === params.sqid);
    if (!found) return undefined;
    const body = (await request.json()) as Record<string, unknown>;
    const refused = staffRefusal(body);
    if (refused) return refused;
    const decided = ["confirmed", "refuted"].includes(found.verification_status);
    if (decided && mockStaffRole() !== "doctor") {
      return HttpResponse.json(
        { detail: "A doctor has decided on this, so only a doctor can change it." },
        { status: 403 },
      );
    }
    const { admission: _admission, check_in: _checkIn, ...fields } = body;
    Object.assign(found, fields, { can_edit: false });
    if (typeof found.blood_group === "string") {
      found.display = `${found.blood_group}${found.rhesus === "negative" ? "−" : "+"}`;
    }
    return HttpResponse.json(found);
  }),
  http.post(api("/api/patients/:hin/:kind/:sqid/review"), async ({ params, request }) => {
    const found = staffRows[String(params.kind)]?.find((item) => item.sqid === params.sqid);
    if (!found) return notFound();
    const body = (await request.json()) as Record<string, unknown>;
    const refused = staffRefusal(body);
    if (refused) return refused;
    Object.assign(found, {
      verification_status: body.verification_status,
      verified_at: new Date().toISOString(),
      reviewed_by_info: doctor,
    });
    return HttpResponse.json(found);
  }),
  http.get(api("/api/patients/health-summary"), () => {
    const activeAllergies = allergies.filter(
      (each) => each.clinical_status === "active" && each.verification_status !== "refuted",
    );
    const activeConditions = conditions.filter((each) => !isPast(each));
    const order = ["severe", "moderate", "mild"];
    const worst = order.find((level) => activeAllergies.some((each) => each.severity === level));
    return HttpResponse.json({
      blood_group: current(bloodGroups),
      genotype: current(genotypes),
      conditions: activeConditions,
      conditions_count: activeConditions.length,
      allergies: activeAllergies,
      allergies_count: activeAllergies.length,
      worst_allergy_severity: worst ?? null,
    });
  }),

  http.get(api("/api/patients/allergies/mine"), () => page(allergies)),
  http.get(api("/api/patients/blood-groups/mine"), () => page(bloodGroups)),
  http.get(api("/api/patients/genotypes/mine"), () => page(genotypes)),

  http.get(api("/api/patients/blood-groups/mine/:sqid"), ({ params }) => {
    const found = bloodGroups.find((each) => each.sqid === params.sqid);
    return found ? HttpResponse.json(found) : notFound();
  }),
  http.get(api("/api/patients/genotypes/mine/:sqid"), ({ params }) => {
    const found = genotypes.find((each) => each.sqid === params.sqid);
    return found ? HttpResponse.json(found) : notFound();
  }),
  http.get(api("/api/patients/conditions/mine"), ({ request }) => {
    const past = new URL(request.url).searchParams.get("tab") === "past";
    return page(conditions.filter((each) => isPast(each) === past));
  }),
  http.get(api("/api/patients/conditions/mine/:sqid"), ({ params }) => {
    const found = conditions.find((each) => each.sqid === params.sqid);
    return found ? HttpResponse.json(found) : notFound();
  }),

  http.get(api("/api/patients/documents/mine"), () =>
    page([...documents].sort((a, b) => b.created_at.localeCompare(a.created_at))),
  ),
  http.post(api("/api/patients/documents"), async ({ request }) => {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return HttpResponse.json({ file: ["No file was submitted."] }, { status: 400 });
    }
    uploads += 1;
    const document = {
      sqid: `doc-upload-${uploads}`,
      title: typeof form.get("title") === "string" ? (form.get("title") as string) : file.name,
      url: `https://example.com/upload-${uploads}`,
      content_type: file.type,
      size: file.size,
      uploaded_by_name: "Chinonso Eze",
      uploaded_by_you: true,
      created_at: new Date().toISOString(),
    };
    documents.unshift(document);
    return HttpResponse.json(document, { status: 201 });
  }),
  http.delete(api("/api/patients/documents/:sqid"), ({ params }) => {
    const index = documents.findIndex((each) => each.sqid === params.sqid);
    if (index === -1) return notFound();
    documents.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(api("/api/records/care-plans/mine"), () =>
    page(carePlans.map(({ problems: _problems, ...plan }) => plan)),
  ),
  http.get(api("/api/records/care-plans/mine/:sqid"), ({ params }) => {
    const found = carePlans.find((each) => each.sqid === params.sqid);
    return found ? HttpResponse.json(found) : notFound();
  }),
];
