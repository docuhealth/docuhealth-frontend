import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { mockViewerHin } from "@/mocks/auth";
import { demoLogins } from "@/mocks/demo-people";
import { otherRecords } from "@/mocks/patient-profiles";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

// The signed-in patient's own records, in the API's shapes (docs/api/openapi.json): visit
// summaries, appointments, drug records and vital signs. The demo patient (any non-staff email on
// the main site's login) is Chinonso Okafor, HIN 1234567890123. Records the API doesn't serve
// patients yet are in src/mocks/patient-pending.ts, keyed to the ids here.

const daysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};
const daysAhead = (days: number, hour = 10) => daysAgo(-days, hour);
/** An hour and a half from now, on the half hour: always the next appointment. */
const soon = () => {
  const date = new Date(Date.now() + 90 * 60 * 1000);
  date.setMinutes(date.getMinutes() < 30 ? 0 : 30, 0, 0);
  return date.toISOString();
};

const abc = { name: "ABC Hospital", sqid: "hosp-abc", email: "info@abc.example.com" };
const luth = { name: "LUTH", sqid: "hosp-luth", email: "info@luth.example.com" };
const reddingtonLab = { name: "Reddington Lab", sqid: "hosp-rlab", email: "lab@red.example.com" };
const reddington = { name: "Reddington Hospital", sqid: "hosp-red", email: "info@red.example.com" };

const okafor = {
  sqid: "staff-okafor",
  firstname: "Adaeze",
  lastname: "Okafor",
  role: "doctor",
  specialization: "Internal Medicine",
};
const bello = {
  sqid: "staff-bello",
  firstname: "Tunde",
  lastname: "Bello",
  role: "doctor",
  specialization: "General Medicine",
};
const nurse = { sqid: "staff-nurse", firstname: "Grace", lastname: "Udo", role: "nurse" };

const patient = {
  hin: "1234567890123",
  firstname: "Chinonso",
  lastname: "Okafor",
  gender: "male",
  dob: "1990-05-14",
};

type Facility = typeof abc;

const reading = (
  id: string,
  at: string,
  hospital: Facility,
  values: {
    bp: string;
    pulse?: number;
    temp?: number;
    spo2?: number;
    weight?: number;
    resp?: number;
    notes?: string;
  },
) => ({
  sqid: `vitals-${id}`,
  created_at: at,
  last_updated: at,
  // Two numbers since 19 Dec; the old text stays on reads until it's removed.
  systolic: Number(values.bp.split("/")[0]) || null,
  diastolic: Number(values.bp.split("/")[1]) || null,
  blood_pressure: values.bp,
  temp: values.temp ?? 36.8,
  resp_rate: values.resp ?? 16,
  heart_rate: values.pulse ?? 72,
  height: 175,
  weight: values.weight ?? 78,
  spo2: values.spo2 ?? 98,
  pain_score: null,
  notes: values.notes ?? null,
  bmi: Math.round(((values.weight ?? 78) / 1.75 ** 2) * 10) / 10,
  staff_info: nurse,
  hospital_info: hospital,
  patient_info: patient,
});

// Every set of vital signs, newest first: the latest visits' and a few years of blood pressure
// for the Trends chart.
const readings = [
  reading("7", daysAgo(5), abc, { bp: "128/80", weight: 78 }),
  // The nurse's note is for staff: the API still sends it, and the patient app mustn't show it.
  reading("6", daysAgo(12), reddingtonLab, {
    bp: "130/82",
    weight: 81,
    notes: "Anxious; repeat the pressure before discharge.",
  }),
  reading("5", daysAgo(40), luth, { bp: "136/86", pulse: 88, temp: 38.4, weight: 80 }),
  reading("4", daysAgo(46), luth, { bp: "138/88", pulse: 92, temp: 37.9, weight: 80 }),
  reading("2024", daysAgo(400), abc, { bp: "136/86", weight: 81 }),
  reading("2023", daysAgo(800), abc, { bp: "140/90", weight: 83 }),
  reading("2021", daysAgo(1500), luth, { bp: "160/100", weight: 85 }),
  reading("2019", daysAgo(2200), reddington, { bp: "150/100", weight: 84 }),
];
const vitalsOf = (id: string) => readings.find((entry) => entry.sqid === `vitals-${id}`) ?? null;

/** A visit's orders in the API's shapes: one order each, with an item per test, scan or medicine. */
const ordersOf = (id: number, at: string, staff: typeof okafor | null, hospital: Facility) => {
  const order = (kind: string) => ({
    sqid: `${kind}-order-${id}`,
    patient_info: patient,
    ordered_by_info: staff,
    hospital_info: hospital,
    created_at: at,
  });
  return {
    labs: (tests: { name: string; status: string }[]) =>
      tests.length
        ? [
            {
              ...order("lab"),
              aggregate_status: tests[0]!.status,
              note: "",
              items_info: tests.map((test, index) => ({
                sqid: `lab-item-${id}-${index}`,
                status: test.status,
                test_info: { name: test.name },
                // A patient gets the result only once a doctor accepts it.
                result_info: test.status.startsWith("result_")
                  ? { parameters_info: [], interpretation: null, comments: null }
                  : null,
              })),
            },
          ]
        : [],
    scans: (scans: { name: string; status: string }[]) =>
      scans.length
        ? [
            {
              ...order("scan"),
              items_info: scans.map((scan, index) => ({
                sqid: `scan-item-${id}-${index}`,
                scan_info: { sqid: `scan-${index}`, loinc_code: "", name: scan.name, parts: [] },
                status: scan.status,
                rejection_reason: null,
                result_info: null,
              })),
            },
          ]
        : [],
    drugs: (names: string[]) =>
      names.length
        ? [
            {
              ...order("drug"),
              aggregate_status: "all_dispensed",
              latest_vitals: null,
              drugs_info: names.map((name, index) => ({
                sqid: `drug-item-${id}-${index}`,
                drug_record: { sqid: `drug-${id}-${index}`, name, strength: null },
                status: "dispensed",
              })),
            },
          ]
        : [],
  };
};

const summary = (
  id: number,
  at: string,
  hospital: Facility,
  staff: typeof okafor | null,
  fields: {
    complaint?: string;
    diagnosis?: string;
    plan?: string;
    labs?: { name: string; status: string }[];
    scans?: { name: string; status: string }[];
    drugs?: string[];
  },
) => ({
  id,
  created_at: at,
  chief_complaint: fields.complaint ?? null,
  primary_diagnosis: fields.diagnosis ?? null,
  treatment_plan: fields.plan ?? null,
  care_instructions: null,
  patient_info: patient,
  staff_info: staff,
  hospital_info: hospital,
  vital_signs_info: vitalsOf(String(id)),
  lab_tests_info: ordersOf(id, at, staff, hospital).labs(fields.labs ?? []),
  scans_info: ordersOf(id, at, staff, hospital).scans(fields.scans ?? []),
  drug_orders_info: ordersOf(id, at, staff, hospital).drugs(fields.drugs ?? []),
  additional_notes: [],
});

const summaries = [
  summary(8, daysAgo(0, 9), reddington, okafor, {
    complaint: "Heart check · Cardiology",
    scans: [{ name: "Echocardiogram", status: "in_progress" }],
  }),
  summary(7, daysAgo(5), abc, okafor, {
    complaint: "Follow-up · Internal Medicine",
    diagnosis: "High blood pressure",
    plan: "Blood pressure is now within target on the higher dose. Haemoglobin is slightly low but improving: keep taking iron-rich foods. Repeat bloods in 3 months.",
    labs: [
      { name: "Full Blood Count", status: "result_ready" },
      { name: "Lipid Profile", status: "result_ready" },
    ],
    scans: [{ name: "Chest X-ray (PA view)", status: "completed" }],
    drugs: ["Amlodipine 10 mg"],
  }),
  summary(6, daysAgo(12), reddingtonLab, null, {
    labs: [
      { name: "Creatinine", status: "result_ready" },
      { name: "HbA1c", status: "result_ready" },
    ],
  }),
  summary(5, daysAgo(40), luth, bello, {
    complaint: "Admission · General medicine",
    diagnosis: "Malaria",
    plan: "Treated with IV artesunate, then oral tablets. Finish the full course and come back if the fever returns.",
    labs: [{ name: "Malaria Parasite Test", status: "result_ready" }],
    drugs: ["Artemether/Lumefantrine"],
  }),
  summary(4, daysAgo(46), luth, bello, {
    complaint: "Emergency",
    diagnosis: "Urinary tract infection",
    scans: [{ name: "Abdominal ultrasound", status: "completed" }],
    drugs: ["Nitrofurantoin 100 mg"],
  }),
  summary(3, daysAgo(400), abc, okafor, {
    complaint: "Fever and body aches",
    diagnosis: "Malaria",
    drugs: ["Artemether/Lumefantrine"],
  }),
  summary(2, daysAgo(1000), abc, okafor, {
    complaint: "Fever and stomach pain",
    diagnosis: "Typhoid fever",
    drugs: ["Ciprofloxacin 500 mg"],
  }),
  summary(1, daysAgo(1250), reddington, null, {
    complaint: "Abdominal pain",
    diagnosis: "Gastroenteritis",
    scans: [{ name: "Echocardiogram", status: "completed" }],
  }),
];

/** `HospitalAppointment`'s fields these leave alone. */
const appointmentDefaults = {
  note: null as string | null,
  cancellation_reason: null as string | null,
  reschedule_reason: null as string | null,
  last_visited: null as string | null,
  closed_at: null as string | null,
  check_in_status: null as string | null,
};

const appointments = [
  {
    ...appointmentDefaults,
    id: 1,
    sqid: "appt-1",
    status: "confirmed",
    scheduled_time: soon(),
    type: "Follow-up",
    last_visited: daysAgo(5),
    staff: {
      sqid: "staff-isaac",
      firstname: "Isaac",
      lastname: "Adeyemi",
      role: "doctor",
      specialization: "Internal Medicine",
    } as typeof okafor | null,
    facility_info: { ...abc, type: "hospital" },
  },
  {
    ...appointmentDefaults,
    id: 2,
    sqid: "appt-2",
    status: "confirmed",
    scheduled_time: daysAhead(20, 10),
    type: "Follow-up",
    staff: okafor as typeof okafor | null,
    facility_info: { ...abc, type: "hospital" },
  },
];
type MockAppointment = (typeof appointments)[number];

/**
 * `GET /api/hospital-ops/appointments/mine`: the two above, plus ones the patient booked from the
 * app: an eye clinic visit at Reddington Hospital still waiting for the hospital to confirm it,
 * and a visit they cancelled. Booking, rescheduling and cancelling (src/mocks/patient-
 * appointments.ts) change this in memory until the page reloads.
 */
export const myAppointments: MockAppointment[] = [
  ...appointments,
  {
    ...appointmentDefaults,
    id: 3,
    sqid: "appt-eye",
    status: "pending",
    scheduled_time: daysAhead(5, 14),
    type: "Follow-up",
    note: "My eyes have been watering for two weeks.",
    staff: null,
    facility_info: { ...reddington, type: "hospital" },
  },
  {
    ...appointmentDefaults,
    id: 4,
    sqid: "appt-past",
    status: "cancelled",
    scheduled_time: daysAgo(20),
    type: "Follow-up",
    cancellation_reason: "I can’t make that time",
    staff: okafor,
    facility_info: { ...abc, type: "hospital" },
  },
];

const drug = (
  sqid: string,
  name: string,
  strength: string,
  days: number,
  fields: {
    status: string;
    quantity: number;
    frequency: string;
    duration: number;
    hospital?: typeof abc;
    /** A doctor's name; a nurse-charted drug has none. */
    prescriber?: [string, string] | null;
  },
) => ({
  sqid,
  name,
  strength,
  route: "oral",
  dose_form: "tablet",
  quantity: fields.quantity,
  unit: "tablets",
  frequency: fields.frequency,
  duration: { value: fields.duration, rate: "days" },
  status: fields.status,
  created_at: daysAgo(days),
  fulfillment_status: "dispensed",
  dispensed_at: daysAgo(days, 11),
  // The course counts from the hand-over (19 Dec handoff).
  ends_at: daysAgo(days - fields.duration, 11),
  hospital_info: { ...(fields.hospital ?? abc), type: "hospital" },
  prescribed_by_info:
    fields.prescriber === null
      ? null
      : {
          firstname: (fields.prescriber ?? ["Adaeze", "Okafor"])[0],
          lastname: (fields.prescriber ?? ["Adaeze", "Okafor"])[1],
          role: "doctor",
          specialization: "Family Medicine",
        },
  pharmacy_info: { name: `${(fields.hospital ?? abc).name} Pharmacy` },
});

const drugs = [
  drug("drug-1", "Amlodipine", "10 mg", 5, {
    status: "ongoing",
    quantity: 90,
    frequency: "od",
    duration: 90,
  }),
  drug("drug-2", "Artemether/Lumefantrine", "80/480 mg", 40, {
    status: "completed",
    quantity: 6,
    frequency: "bd",
    duration: 3,
    hospital: luth,
    prescriber: ["Tunde", "Bello"],
  }),
  drug("drug-3", "Nitrofurantoin", "100 mg", 46, {
    status: "completed",
    quantity: 14,
    frequency: "bd",
    duration: 7,
  }),
  drug("drug-4", "Amlodipine", "5 mg", 200, {
    status: "stopped",
    quantity: 90,
    frequency: "od",
    duration: 90,
  }),
  drug("drug-5", "Ferrous sulphate", "200 mg", 220, {
    status: "completed",
    quantity: 90,
    frequency: "od",
    duration: 90,
  }),
  drug("drug-6", "Artemether/Lumefantrine", "80/480 mg", 400, {
    status: "completed",
    quantity: 6,
    frequency: "bd",
    duration: 3,
  }),
  drug("drug-7", "Ciprofloxacin", "500 mg", 1000, {
    status: "completed",
    quantity: 14,
    frequency: "bd",
    duration: 7,
    hospital: luth,
    // Charted by a nurse: no prescriber.
    prescriber: null,
  }),
];

const page = <T>(items: T[]) => ({
  count: items.length,
  next: null,
  previous: null,
  results: items,
});

// The patient's visit timeline (`GET /api/patients/visits`): a check-in for each summarised
// visit, one more with no summary yet, and the appointments, newest first.
const checkIn = (id: string, at: string, hospital: Facility, open = false) => ({
  sqid: `checkin-${id}`,
  status: open ? "nursing_active" : "closed",
  hospital_info: hospital,
  patient_info: patient,
  created_at: at,
  escalated_at: null,
  closed_at: open ? null : at,
});
const checkIns = [
  ...summaries.map((visit) =>
    checkIn(String(visit.id), visit.created_at, visit.hospital_info as Facility),
  ),
  checkIn("no-summary", daysAgo(20, 14), luth),
];
// A stay at LUTH (the one visit summary 5 wrote up), discharged after 4 nights (19 Dec handoff).
const admissions = [
  {
    sqid: "admission-luth",
    status: "discharged",
    hospital_info: { ...luth, type: "hospital" },
    created_at: daysAgo(40, 15),
    discharge_date: daysAgo(36, 11),
    nights_stayed: 4,
  },
].map((admission) => ({
  type: "admission",
  time: admission.created_at,
  appointment: null,
  check_in: null,
  admission,
}));

const timeline = [
  ...appointments.map((appointment) => ({
    type: "appointment",
    time: appointment.scheduled_time,
    appointment,
    check_in: null,
  })),
  ...checkIns.map((entry) => ({
    type: "check-in",
    time: entry.created_at,
    appointment: null,
    check_in: entry,
  })),
].sort((a, b) => b.time.localeCompare(a.time));

// The record reads (19 Dec handoff): what each summarised visit left on the patient's record, on
// its check-in, as the API lists them. A lab test counts as accepted once its result is ready.
const typed = (hospital: Facility) => ({ ...hospital, type: "hospital" });
const recordEvent = (
  sqid: string,
  recordType: string,
  at: string,
  hospital: Facility,
  record: Record<string, unknown>,
  openAs: { type: string; id: string } | null = null,
) => ({
  sqid,
  record_type: recordType,
  created_at: at,
  hospital_info: typed(hospital),
  open_as: openAs,
  record: { sqid, created_at: at, ...record },
});
const recordsOf = (visit: (typeof summaries)[number]) => {
  const at = visit.created_at;
  const hospital = visit.hospital_info as Facility;
  return [
    ...(visit.vital_signs_info
      ? [
          recordEvent(
            visit.vital_signs_info.sqid,
            "vital_signs",
            at,
            hospital,
            visit.vital_signs_info,
          ),
        ]
      : []),
    ...(visit.chief_complaint
      ? [
          recordEvent(
            `soap-note-${visit.id}`,
            "soap_note",
            at,
            hospital,
            {
              chief_complaint: visit.chief_complaint,
              primary_diagnosis: visit.primary_diagnosis,
              staff_info: visit.staff_info,
            },
            { type: "soap_note", id: `soap-note-${visit.id}` },
          ),
        ]
      : []),
    ...visit.drug_orders_info.flatMap((order) =>
      order.drugs_info.map((item) =>
        recordEvent(item.drug_record.sqid, "drug_record", at, hospital, {
          name: item.drug_record.name,
          strength: item.drug_record.strength,
          staff_info: visit.staff_info,
        }),
      ),
    ),
    ...visit.lab_tests_info.flatMap((order) =>
      order.items_info
        .filter((item) => item.status === "result_ready")
        .map((item) =>
          recordEvent(
            `lab-result-${item.sqid}`,
            "lab_test_result",
            at,
            hospital,
            {
              item: item.sqid,
              test_info: { ...item.test_info, category: null },
              interpretation: null,
              comments: null,
              parameters_info: [],
              status: "result_accepted_by_doctor",
            },
            { type: "lab_result", id: item.sqid },
          ),
        ),
    ),
    ...visit.scans_info.flatMap((order) =>
      order.items_info
        .filter((item) => item.status === "completed")
        .map((item) =>
          recordEvent(
            `scan-result-${item.sqid}`,
            "scan_result",
            at,
            hospital,
            {
              scan_info: { sqid: item.scan_info.sqid, name: item.scan_info.name },
              impression: "No acute findings.",
              status: "approved",
            },
            { type: "scan_result", id: item.sqid },
          ),
        ),
    ),
  ];
};
const checkInRecords = new Map(summaries.map((visit) => [`checkin-${visit.id}`, recordsOf(visit)]));
// The LUTH stay: summary 5's records but its note, and the doctor's discharge form.
const stayRecords = new Map([
  [
    "admission-luth",
    [
      ...recordsOf(summaries.find((visit) => visit.id === 5)!).filter(
        (event) => event.record_type !== "soap_note",
      ),
      recordEvent(
        "discharge-5",
        "doctor_discharge_form",
        daysAgo(36, 11),
        luth,
        { primary_diagnosis: "Malaria", discharged_by_info: bello },
        { type: "inpatient_discharge", id: "discharge-5" },
      ),
    ],
  ],
]);
/** Every record on the demo patient's timeline, by its event's sqid. */
export const recordEvents = [
  ...new Map(
    [...checkInRecords.values(), ...stayRecords.values()]
      .flat()
      .map((event) => [event.sqid, event]),
  ).values(),
];
const categories: Record<string, string[]> = {
  results: ["lab_test_result"],
  imaging: ["scan_result"],
  medication: ["drug_record"],
  vitals: ["vital_signs"],
  notes: ["soap_note", "doctor_discharge_form"],
};
const recordsTimeline = (category: string | null, facility: string | null) =>
  [
    ...(category === null || category === "visits"
      ? [
          ...checkIns.map((entry) => ({
            type: "check-in",
            time: entry.created_at,
            record: null,
            check_in: { ...entry, hospital_info: typed(entry.hospital_info) },
            admission: null,
          })),
          ...admissions.map((entry) => ({
            type: "admission",
            time: entry.time,
            record: null,
            check_in: null,
            admission: entry.admission,
          })),
        ]
      : []),
    ...(category === "visits"
      ? []
      : recordEvents
          .filter((event) => category === null || categories[category]!.includes(event.record_type))
          .map((event) => ({
            type: "record",
            time: event.created_at,
            record: event,
            check_in: null,
            admission: null,
          }))),
  ]
    .filter(
      (entry) =>
        facility === null ||
        (entry.record ?? entry.check_in ?? entry.admission)!.hospital_info.sqid === facility,
    )
    .sort((a, b) => b.time.localeCompare(a.time));
const myFacilities = () =>
  [abc, luth, reddington, reddingtonLab]
    .map((hospital) => {
      const visits = recordsTimeline("visits", hospital.sqid);
      return {
        sqid: hospital.sqid,
        name: hospital.name,
        type: hospital === reddingtonLab ? "laboratory" : "hospital",
        street: null,
        city: hospital === luth ? "Idi-Araba" : hospital === abc ? "Ikeja" : "Victoria Island",
        state: "Lagos",
        country: "Nigeria",
        last_visit: visits[0]?.time ?? null,
        records_count: recordEvents.filter((event) => event.hospital_info.sqid === hospital.sqid)
          .length,
      };
    })
    .sort((a, b) => (b.last_visit ?? "").localeCompare(a.last_visit ?? ""));

// Trends (`GET /api/records/trends/mine`): the vital signs above, and lab values by parameter
// (the doctor's mock catalogue's param-hb, param-a1c, param-cr), the latest from the demo visits.
const labPoint = (value: number, days: number, hospital: Facility) => ({
  time: daysAgo(days),
  value,
  hospital_info: typed(hospital),
});
const labTrends: Record<string, { unit: string; points: ReturnType<typeof labPoint>[] }> = {
  "param-hb": {
    unit: "g/dL",
    points: [
      labPoint(11.2, 1500, luth),
      labPoint(12.4, 800, abc),
      labPoint(11.9, 400, abc),
      labPoint(11.2, 5, abc),
    ],
  },
  "param-a1c": {
    unit: "%",
    points: [
      labPoint(6.4, 1500, luth),
      labPoint(5.9, 800, abc),
      labPoint(6.1, 400, abc),
      labPoint(6.0, 12, reddingtonLab),
    ],
  },
  "param-cr": {
    unit: "µmol/L",
    points: [
      labPoint(95, 1500, luth),
      labPoint(85, 800, abc),
      labPoint(92, 400, abc),
      labPoint(88, 12, reddingtonLab),
    ],
  },
};
const vitalTrendUnits: Record<string, string> = {
  blood_pressure: "mmHg",
  weight: "kg",
  height: "cm",
  temp: "°C",
  heart_rate: "bpm",
  resp_rate: "breaths/min",
  spo2: "%",
};
const rangeDays: Record<string, number> = { "1Y": 365, "3Y": 3 * 365, "5Y": 5 * 365 };

const visitMetrics = {
  total_visits: checkIns.length,
  last_visit: summaries[0]!.created_at,
  last_check_in: summaries[0]!.created_at,
  upcoming_appointment: {
    sqid: appointments[0]!.sqid,
    status: "pending",
    scheduled_time: appointments[0]!.scheduled_time,
  },
  patient_info: { ...patient, phone_num: "08031234567", email: "c@example.com", acct_type: null },
};

/**
 * Whose record a patient call is about: the demo patient's with no `X-Acting-For` (or their own
 * HIN), a dependant's or proxy patient's (src/mocks/patient-profiles.ts), else null, which the
 * API answers with a 404 that doesn't say whether the HIN exists.
 */
export function actingFor(request: Request) {
  const hin = request.headers.get("X-Acting-For");
  if (!hin || hin === patient.hin) return { hin: patient.hin, own: true as const };
  const other = otherRecords[hin];
  return other ? { hin, own: false as const, ...other } : null;
}

export const notLinked = () =>
  HttpResponse.json({ detail: "No patient with this HIN that you can act for." }, { status: 404 });

export const patientHandlers = [
  // The old by-HIN route is gone (15 Dec handoff): a 404, as on the API.
  http.get(api("/api/records/summaries/:hin"), () =>
    HttpResponse.json({ detail: "Not found." }, { status: 404 }),
  ),
  http.get(api("/api/records/summaries"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    return HttpResponse.json(page(who.own ? summaries : who.summaries));
  }),
  http.get(api("/api/hospital-ops/appointments/mine"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const list = who.own ? myAppointments : who.appointments;
    return HttpResponse.json(page([...list].sort((a, b) => b.id - a.id)));
  }),
  // Filters (19 Dec handoff): an unknown hospital or status is a 400.
  http.get(api("/api/pharmacy/patients/drug-records"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const params = new URL(request.url).searchParams;
    const facility = params.get("facility");
    const status = params.get("status");
    const search = params.get("search")?.toLowerCase();
    if (facility && ![abc, luth, reddington].some(({ sqid }) => sqid === facility)) {
      return HttpResponse.json({ facility: ["Unknown hospital."] }, { status: 400 });
    }
    if (status && !["ongoing", "completed", "stopped"].includes(status)) {
      return HttpResponse.json({ status: ["Invalid status."] }, { status: 400 });
    }
    const shown = (who.own ? drugs : []).filter(
      (each) =>
        (!facility || each.hospital_info.sqid === facility) &&
        (!status || each.status === status) &&
        (!search || each.name.toLowerCase().includes(search)),
    );
    return HttpResponse.json(page(shown));
  }),
  http.get(api("/api/records/vital-signs/mine"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    return HttpResponse.json(page(who.own ? readings : []));
  }),
  http.get(api("/api/patients/visits"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    if (!who.own) {
      return HttpResponse.json(
        page(
          who.appointments.map((each) => ({
            type: "appointment",
            time: each.scheduled_time,
            appointment: each,
            check_in: null,
          })),
        ),
      );
    }
    const type = new URL(request.url).searchParams.get("type");
    if (type && !["check-ins", "appointments", "admissions"].includes(type)) {
      return HttpResponse.json({ type: ["Invalid type."] }, { status: 400 });
    }
    if (type === "check-ins") return HttpResponse.json(page(checkIns));
    if (type === "appointments") return HttpResponse.json(page(appointments));
    if (type === "admissions") return HttpResponse.json(page(admissions));
    return HttpResponse.json(
      page([...timeline, ...admissions].sort((a, b) => b.time.localeCompare(a.time))),
    );
  }),
  http.get(api("/api/records/timeline/mine"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    if (!who.own) return HttpResponse.json(page([]));
    const params = new URL(request.url).searchParams;
    const category = params.get("category");
    if (category && category !== "visits" && !(category in categories)) {
      return HttpResponse.json({ category: ["Invalid category."] }, { status: 400 });
    }
    return HttpResponse.json(page(recordsTimeline(category, params.get("facility"))));
  }),
  http.get(api("/api/records/:kind/mine/:sqid/records"), ({ params, request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const list =
      params.kind === "check-ins"
        ? (checkInRecords.get(String(params.sqid)) ??
          (checkIns.some((entry) => entry.sqid === params.sqid) ? [] : undefined))
        : params.kind === "admissions"
          ? stayRecords.get(String(params.sqid))
          : undefined;
    if (!who.own || !list) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    return HttpResponse.json(
      page(list.toSorted((a, b) => a.created_at.localeCompare(b.created_at))),
    );
  }),
  http.get(api("/api/records/trends/mine"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const params = new URL(request.url).searchParams;
    const range = params.get("range") ?? "";
    const metric = params.get("metric");
    const parameter = params.get("parameter");
    if (!(range in rangeDays)) {
      return HttpResponse.json({ range: ["Choose 1Y, 3Y or 5Y."] }, { status: 400 });
    }
    if (!metric === !parameter) {
      return HttpResponse.json(
        { non_field_errors: ["Send exactly one of metric and parameter."] },
        { status: 400 },
      );
    }
    const since = daysAgo(rangeDays[range]!);
    if (metric) {
      if (!(metric in vitalTrendUnits)) {
        return HttpResponse.json({ metric: ["Invalid metric."] }, { status: 400 });
      }
      const points = (who.own ? readings : [])
        .filter((entry) => entry.created_at >= since)
        .flatMap((entry): { time: string; [value: string]: string | number }[] => {
          if (metric === "blood_pressure") {
            return entry.systolic && entry.diastolic
              ? [{ time: entry.created_at, systolic: entry.systolic, diastolic: entry.diastolic }]
              : [];
          }
          const value = (entry as unknown as Record<string, number | null>)[metric];
          return value == null ? [] : [{ time: entry.created_at, value }];
        })
        .toSorted((a, b) => a.time.localeCompare(b.time));
      return HttpResponse.json({ metric, unit: vitalTrendUnits[metric], range, points });
    }
    const trend = labTrends[parameter!];
    if (!trend) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    return HttpResponse.json({
      parameter,
      unit: trend.unit,
      range,
      points: who.own ? trend.points.filter((point) => point.time >= since) : [],
    });
  }),
  http.get(api("/api/records/facilities/mine"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    return HttpResponse.json(page(who.own ? myFacilities() : []));
  }),
  http.get(api("/api/patients/visit-metrics"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    // The demo teen and new adult (demo-people.ts) see the demo patient's numbers as theirs.
    const viewer = Object.values(demoLogins).find((each) => each?.hin === mockViewerHin());
    if (who.own) {
      return HttpResponse.json(viewer ? { ...visitMetrics, patient_info: viewer } : visitMetrics);
    }
    const [first = "", last = ""] = who.name.split(" ");
    return HttpResponse.json({
      total_visits: who.summaries.length,
      last_visit: null,
      last_check_in: null,
      upcoming_appointment: who.appointments[0]
        ? {
            sqid: who.appointments[0].sqid,
            status: who.appointments[0].status,
            scheduled_time: who.appointments[0].scheduled_time,
          }
        : null,
      patient_info: { hin: who.hin, firstname: first, lastname: last },
    });
  }),
];
