import { HttpResponse, http } from "msw";
import { env } from "@/env";

// The doctor's front line, faked with the real API's paths and shapes (as staging returns them).
// The signed-in doctor is the staff mock's Raphael Jonnas (staff-1).

const api = (path: string) => `${env.VITE_API_URL}${path}`;

const MINUTE = 60_000;
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();

const me = { sqid: "staff-1", firstname: "Raphael", lastname: "Jonnas", role: "doctor" };
const colleague = { sqid: "staff-2", firstname: "Sarah", lastname: "Adeyemi", role: "doctor" };
const nurse = { sqid: "staff-3", firstname: "Heritech", lastname: "Riel", role: "nurse" };

const patient = (
  hin: string,
  firstname: string,
  lastname: string,
  gender: string,
  dob: string,
) => ({
  hin,
  firstname,
  lastname,
  gender,
  dob,
});
const vitals = (minutes: number) => ({
  sqid: `vitals-${minutes}`,
  created_at: minutesAgo(minutes),
  systolic: 130,
  diastolic: 85,
  blood_pressure: "130/85",
  temp: 37.9,
  heart_rate: 96,
  resp_rate: 18,
  spo2: 97,
  height: null,
  weight: null,
  pain_score: 3,
  notes: "Feverish and a little breathless on arrival; rechecked after paracetamol.",
  bmi: null,
});

type CheckIn = {
  sqid: string;
  status: string;
  patient_info: ReturnType<typeof patient>;
  created_at: string;
  escalated_at: string;
  closed_at: string | null;
  triage_priority: string;
  escalated_by: typeof nurse;
  claimed_by: typeof me | null;
  reserved_by: null;
  latest_vitals: ReturnType<typeof vitals>;
};

const checkIn = (
  sqid: string,
  status: string,
  who: ReturnType<typeof patient>,
  minutes: number,
  triage: string,
  claimedBy: typeof me | null = null,
): CheckIn => ({
  sqid,
  status,
  patient_info: who,
  created_at: minutesAgo(minutes + 30),
  escalated_at: minutesAgo(minutes),
  closed_at: null,
  triage_priority: triage,
  escalated_by: nurse,
  claimed_by: claimedBy,
  reserved_by: null,
  latest_vitals: vitals(minutes),
});

const checkIns: CheckIn[] = [
  checkIn(
    "dc-1",
    "doctor_idle",
    patient("4200000000001", "Tunde", "Bakare", "male", "1980-02-14"),
    35,
    "urgent",
  ),
  checkIn(
    "dc-2",
    "doctor_active",
    patient("4200000000002", "Ngozi", "Eze", "female", "1993-07-08"),
    50,
    "routine",
    me,
  ),
  checkIn(
    "dc-3",
    "doctor_active",
    patient("4200000000003", "Kelechi", "Nnamdi", "male", "1977-12-01"),
    55,
    "routine",
    colleague,
  ),
  checkIn(
    "dc-4",
    "doctor_seen",
    patient("4200000000004", "Zainab", "Bello", "female", "2002-03-19"),
    120,
    "routine",
    me,
  ),
  checkIn(
    "dc-5",
    "doctor_active",
    patient("4200000000005", "Amina", "Yusuf", "female", "1989-05-30"),
    65,
    "routine",
    me,
  ),
];

type Note = Record<string, unknown> & { sqid: string; additional_notes: unknown[] };

/** Encounter notes by patient HIN, newest first. */
const notes = new Map<string, Note[]>([
  [
    "4200000000002",
    [
      {
        sqid: "note-1",
        created_at: minutesAgo(60 * 24 * 30),
        staff_info: { ...colleague, specialization: null },
        chief_complaint: "Headache for a week",
        history_of_complain: "Worse in the mornings.",
        primary_diagnosis: "Tension headache",
        treatment_plan: ["Paracetamol 1g as needed"],
        care_instructions: ["Rest, fluids, limit screen time"],
        drug_history_allergies: [],
        is_shared: true,
        next_appointment_info: null,
        additional_notes: [],
      },
    ],
  ],
]);

type LabItem = {
  sqid: string;
  status: string;
  test_info: { sqid: string; name: string };
  rejection_reason?: string;
  result_info: {
    status: string;
    interpretation: string | null;
    parameters_info: { value: string; parameter_info: { name: string; unit: string | null } }[];
  };
};

/** Lab orders by patient HIN, as `LabTestOrder`. */
const labOrders = new Map<
  string,
  {
    sqid: string;
    created_at: string;
    ordered_by_info: object;
    note: null;
    aggregate_status: string;
    items_info: LabItem[];
  }[]
>([
  [
    "4200000000002",
    [
      {
        sqid: "lab-order-1",
        created_at: minutesAgo(60 * 24 * 29),
        ordered_by_info: { ...colleague, specialization: null },
        note: null,
        aggregate_status: "completed",
        items_info: [
          {
            sqid: "lab-item-1",
            status: "result_accepted_by_doctor",
            test_info: { sqid: "t-1", name: "Full Blood Count" },
            result_info: {
              status: "accepted",
              interpretation: "Within normal limits.",
              parameters_info: [
                { value: "13.2", parameter_info: { name: "Haemoglobin", unit: "g/dL" } },
                { value: "6.1", parameter_info: { name: "White cells", unit: "×10⁹/L" } },
              ],
            },
          },
        ],
      },
      {
        sqid: "lab-order-2",
        created_at: minutesAgo(60 * 5),
        ordered_by_info: { ...colleague, specialization: null },
        note: null,
        aggregate_status: "completed",
        items_info: [
          {
            sqid: "lab-item-2",
            status: "result_accepted_by_lab_admin",
            test_info: { sqid: "t-2", name: "Fasting Blood Glucose" },
            result_info: {
              status: "lab_admin_approved",
              interpretation: "Raised; consistent with poor control.",
              parameters_info: [
                { value: "146", parameter_info: { name: "Fasting Blood Glucose", unit: "mg/dL" } },
              ],
            },
          },
        ],
      },
      {
        sqid: "lab-order-3",
        created_at: minutesAgo(60 * 2),
        ordered_by_info: { ...me, specialization: null },
        note: null,
        aggregate_status: "pending",
        items_info: [
          // In, but not yet checked by the lab admin.
          {
            sqid: "lab-item-3",
            status: "result_ready",
            test_info: { sqid: "t-3", name: "Malaria Parasite" },
            result_info: {
              status: "pending",
              interpretation: "No parasites seen.",
              parameters_info: [{ value: "Negative", parameter_info: { name: "MP", unit: null } }],
            },
          },
          // Sent back by the lab admin, to be done again.
          {
            sqid: "lab-item-4",
            status: "in_progress",
            test_info: { sqid: "t-4", name: "Urinalysis" },
            rejection_reason: "The sample was too small.",
            result_info: {
              status: "lab_admin_rejected",
              interpretation: null,
              parameters_info: [
                { value: "Trace", parameter_info: { name: "Protein", unit: null } },
              ],
            },
          },
        ],
      },
    ],
  ],
]);

/** Scan reports waiting for a doctor, as `ScanOrderItemWithPendingResult`. */
const pendingScans = [
  {
    sqid: "scan-item-1",
    status: "image_collected",
    order_info: {
      sqid: "scan-order-1",
      patient_info: {
        hin: "4200000000002",
        firstname: "Bisi",
        lastname: "Adewale",
        gender: "female",
        dob: "1990-03-14",
      },
      ordered_by_info: { ...colleague, specialization: null },
      created_at: minutesAgo(60 * 6),
    },
    scan_info: { sqid: "scan-1", name: "Chest X-ray, PA view" },
    pending_result: {
      sqid: "scan-result-1",
      clinical_indication: "Cough for three weeks",
      findings: ["Patchy opacity in the right lower zone"],
      impression: ["Right lower lobe pneumonia"],
      recommendation: ["Repeat after treatment"],
      extra_comment: null,
      reporter_name: "Emeka Obi",
      reporter_specialty: "Radiology",
      reported_at: minutesAgo(60 * 2),
      status: "pending",
    },
  },
];

/** Every lab test order item, wherever it is. */
const labItems = () => [...labOrders.values()].flat().flatMap((order) => order.items_info);

/**
 * The signed-in doctor's tests, newest order first, as `LabTestOrderItemWithPatient`: with the
 * patient, the order, and the result in whatever state it's in.
 */
const doctorLabItems = () =>
  [...labOrders]
    .flatMap(([hin, orders]) =>
      orders.map((order) => ({
        order,
        patient: checkIns.find(({ patient_info }) => patient_info.hin === hin)?.patient_info,
      })),
    )
    .sort((a, b) => b.order.created_at.localeCompare(a.order.created_at))
    .flatMap(({ order, patient }) =>
      order.items_info.map(({ sqid, status, test_info, rejection_reason, result_info }) => ({
        sqid,
        order_sqid: order.sqid,
        test: 2,
        test_info,
        status,
        specimen_collected_at: minutesAgo(60 * 4),
        rejection_reason: rejection_reason ?? null,
        result_info,
        patient_info: patient,
      })),
    );

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const series = (values: number[]) =>
  months.map((label, index) => ({ label, value: values[index] ?? 0 }));

function page<T>(items: T[], request: Request) {
  const params = new URL(request.url).searchParams;
  const pageNumber = Number(params.get("page") ?? 1);
  const size = Number(params.get("size") ?? 10);
  return {
    count: items.length,
    next: null,
    previous: null,
    results: items.slice((pageNumber - 1) * size, pageNumber * size),
  };
}

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });

function checkInFor(sqid: unknown) {
  return checkIns.find((entry) => entry.sqid === sqid);
}

export const doctorHandlers = [
  http.get(api("/api/hospital-ops/check-ins/doctor-queue"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const status = params.get("status") ?? "doctor_idle";
    const mine = params.get("mine");
    if (mine !== null && mine !== "true" && mine !== "false") {
      return HttpResponse.json({ mine: ["Must be a valid boolean."] }, { status: 400 });
    }
    return HttpResponse.json(
      page(
        checkIns.filter(
          (entry) =>
            entry.status === status &&
            // As the API: only the consultations the signed-in doctor holds.
            (mine !== "true" || (status === "doctor_active" && entry.claimed_by?.sqid === me.sqid)),
        ),
        request,
      ),
    );
  }),
  // One of the doctors' check-ins: open, as the checked-in list shows it, or closed.
  http.get(api("/api/hospital-ops/check-ins/:sqid"), ({ params }) => {
    const entry = checkInFor(params.sqid);
    if (!entry) return undefined;
    const { sqid, status, patient_info, created_at, closed_at, latest_vitals } = entry;
    return HttpResponse.json(
      status === "closed"
        ? { sqid, patient_info, created_at, closed_by_info: me, closed_at }
        : { sqid, status, patient_info, created_at, latest_vitals, admission_request_status: null },
    );
  }),
  http.post(api("/api/hospital-ops/check-ins/:sqid/claim"), ({ params }) => {
    const entry = checkInFor(params.sqid);
    if (!entry) return notFound();
    if (entry.status === "doctor_active" && entry.claimed_by?.sqid !== me.sqid) {
      return HttpResponse.json(
        { detail: "Another doctor is seeing this patient." },
        { status: 400 },
      );
    }
    Object.assign(entry, { status: "doctor_active", claimed_by: me });
    return HttpResponse.json({ detail: "Claimed." });
  }),
  http.post(api("/api/hospital-ops/check-ins/:sqid/end-encounter"), ({ params }) => {
    const entry = checkInFor(params.sqid);
    if (!entry) return notFound();
    entry.status = "doctor_seen";
    return HttpResponse.json({ detail: "Encounter ended." });
  }),
  // The front desk's mock checks its own queue out; this one checks out the doctors'.
  http.post(api("/api/hospital-ops/check-ins/:sqid/close"), ({ params }) => {
    const entry = checkInFor(params.sqid);
    if (!entry) return undefined;
    Object.assign(entry, { status: "closed", closed_at: new Date().toISOString() });
    return HttpResponse.json({ detail: "Checked out." });
  }),
  http.get(api("/api/records/patients/:hin/soap-notes"), ({ params, request }) =>
    HttpResponse.json(page(notes.get(String(params.hin)) ?? [], request)),
  ),
  // As staging does since Dec: a multipart form (a JSON body is a 415), lists sent as JSON text.
  http.post(api("/api/hospital-ops/soap-notes"), async ({ request }) => {
    if (request.headers.get("content-type")?.includes("application/json")) {
      return HttpResponse.json(
        { detail: 'Unsupported media type "application/json" in request.' },
        { status: 415 },
      );
    }
    const form = await request.formData();
    const listFields = new Set([
      "investigations",
      "problems_list",
      "care_instructions",
      "drug_history_allergies",
      "general_exam",
      "systemic_exam",
      "bedside_tests",
      "treatment_plan",
    ]);
    const body = Object.fromEntries(
      [...form.entries()].map(([key, value]) => {
        const text = typeof value === "string" ? value : value.name;
        if (listFields.has(key)) return [key, JSON.parse(text) as string[]];
        if (key === "is_shared") return [key, text === "true"];
        return [key, text];
      }),
    ) as Record<string, unknown> & {
      patient: string;
      check_in: string;
      chief_complaint?: string;
      primary_diagnosis?: string;
      care_instructions?: string[];
    };
    const entry = checkInFor(body.check_in);
    if (!entry || entry.claimed_by?.sqid !== me.sqid || entry.status !== "doctor_active") {
      return HttpResponse.json(
        { detail: "Only the doctor seeing this patient can write the note." },
        { status: 403 },
      );
    }
    if (!body.chief_complaint || !body.primary_diagnosis || !body.care_instructions?.length) {
      return HttpResponse.json({ chief_complaint: ["This field is required."] }, { status: 400 });
    }
    const note: Note = {
      ...body,
      sqid: `note-${Date.now()}`,
      created_at: new Date().toISOString(),
      staff_info: { ...me, specialization: null },
      next_appointment_info: null,
      additional_notes: [],
    };
    notes.set(body.patient, [note, ...(notes.get(body.patient) ?? [])]);
    return HttpResponse.json(note, { status: 201 });
  }),
  http.post(api("/api/records/soap-note/additional-notes"), async ({ request }) => {
    const { soap_note, note } = (await request.json()) as { soap_note: string; note: string };
    const found = [...notes.values()].flat().find(({ sqid }) => sqid === soap_note);
    if (!found) return notFound();
    // The reply names a note by `sqid` since the notifications release (no `id`).
    const added = { sqid: `added-${Date.now()}`, note, created_at: new Date().toISOString() };
    found.additional_notes.push(added);
    return HttpResponse.json(added, { status: 201 });
  }),
  http.get(api("/api/lab/patients/:hin/test-orders"), ({ params, request }) =>
    HttpResponse.json(page(labOrders.get(String(params.hin)) ?? [], request)),
  ),
  http.get(api("/api/lab/doctor-test-order-items"), ({ request }) => {
    const status = new URL(request.url).searchParams.get("status");
    const items = doctorLabItems().filter((item) => !status || item.status === status);
    return HttpResponse.json(page(items, request));
  }),
  http.patch(
    api("/api/lab/test-orders/items/:sqid/result/:decision"),
    async ({ params, request }) => {
      // The doctor's decisions only; the lab admin's approval is the lab scientist mock's.
      if (params.decision !== "approve-by-doctor" && params.decision !== "reject-by-doctor") return;
      const item = labItems().find(({ sqid }) => sqid === params.sqid);
      if (!item) return notFound();
      if (item.status !== "result_accepted_by_lab_admin") {
        return HttpResponse.json(
          { detail: "Only results the lab admin has approved can be reviewed." },
          { status: 400 },
        );
      }
      if (params.decision === "reject-by-doctor") {
        const { rejection_reason } = (await request.json()) as { rejection_reason?: string };
        if (!rejection_reason) {
          return HttpResponse.json(
            { rejection_reason: ["This field is required."] },
            { status: 400 },
          );
        }
        // As the API does: the test goes back to the lab, keeping the refused result and reason.
        item.status = "in_progress";
        item.rejection_reason = rejection_reason;
        item.result_info.status = "rejected";
        return HttpResponse.json({ rejection_reason });
      }
      item.status = "result_accepted_by_doctor";
      item.result_info.status = "accepted";
      return HttpResponse.json({ sqid: item.sqid, status: item.status });
    },
  ),
  http.get(api("/api/radiology/results/pending"), ({ request }) =>
    HttpResponse.json(page(pendingScans, request)),
  ),
  http.patch(api("/api/radiology/results/:sqid/:decision"), async ({ params, request }) => {
    const index = pendingScans.findIndex(
      ({ pending_result }) => pending_result.sqid === params.sqid,
    );
    if (index < 0) return notFound();
    if (params.decision === "reject") {
      const { rejection_reason } = (await request.json()) as { rejection_reason?: string };
      if (!rejection_reason) {
        return HttpResponse.json(
          { rejection_reason: ["This field is required."] },
          { status: 400 },
        );
      }
    }
    pendingScans.splice(index, 1);
    return HttpResponse.json({ sqid: params.sqid });
  }),
  http.get(api("/api/hospital-ops/dashboards/doctor"), () =>
    HttpResponse.json({
      summary: {
        total_appointments: { value: 77, increase: 12 },
        total_referrals: { value: 13, increase: -40 },
        total_admissions: { value: 25, increase: 8 },
      },
      charts: {
        admissions_overview: series([2, 3, 0, 1, 4, 1, 1, 2, 6, 3, 2, 0]),
        discharged_patients: series([0, 2, 0, 0, 3, 0, 1, 1, 7, 10, 2, 0]),
      },
    }),
  ),
  http.post(api("/api/records/vital-signs/requests"), async ({ request }) => {
    const body = (await request.json()) as { patient_hin?: string; check_in?: string };
    if (!body.patient_hin || !body.check_in) {
      return HttpResponse.json({ check_in: ["This field is required."] }, { status: 400 });
    }
    return HttpResponse.json(
      { sqid: `vr-${Date.now()}`, status: "requested", ...body },
      { status: 201 },
    );
  }),
];
