import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { seun } from "@/mocks/demo-people";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

// Switching whose record the demo patient views: Damilola Adeyemi (6, a dependant, HIN 55120934)
// and Grace Adeyemi (HIN 55190221, whose proxy the demo patient is in src/mocks/patient-family.ts).
// Their records are served by the real endpoints with `X-Acting-For` (`otherRecords`, read by
// src/mocks/patient.ts); immunizations, growth and the like are TODO(api) pending data.

const DAMILOLA = "55120934";
const GRACE = "55190221";

const daysFrom = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const luth = { name: "LUTH", sqid: "hosp-luth", email: "info@luth.example.com" };
const paediatrician = {
  sqid: "staff-eze",
  firstname: "Ngozi",
  lastname: "Eze",
  role: "doctor",
  specialization: "Paediatrics",
};
const damilola = {
  hin: DAMILOLA,
  firstname: "Damilola",
  lastname: "Adeyemi",
  gender: "male",
  dob: "2020-10-20",
};

// Ids well clear of the demo patient's ("1"–"8"), so none of their pending records match.
const summary = (
  id: number,
  at: string,
  fields: { complaint: string; diagnosis: string; labs?: string[] },
) => ({
  id,
  created_at: at,
  chief_complaint: fields.complaint,
  primary_diagnosis: fields.diagnosis,
  treatment_plan: null,
  care_instructions: null,
  patient_info: damilola,
  staff_info: paediatrician,
  hospital_info: luth,
  vital_signs_info: null,
  lab_tests_info: (fields.labs ?? []).map((name, index) => ({
    sqid: `lab-order-${id}-${index}`,
    aggregate_status: "result_ready",
    created_at: at,
    items_info: [{ sqid: `lab-item-${id}-${index}`, status: "result_ready", test_info: { name } }],
  })),
  scans_info: [],
  drug_orders_info: [],
  additional_notes: [],
});

const damilolaSummaries = [
  summary(901, daysFrom(-50), {
    complaint: "Fever · Paediatrics",
    diagnosis: "Malaria",
    labs: ["Malaria test"],
  }),
  summary(902, daysFrom(-120), { complaint: "Cough · Paediatrics", diagnosis: "Mild asthma" }),
  summary(903, daysFrom(-300), { complaint: "Rash · Paediatrics", diagnosis: "Eczema" }),
  summary(904, daysFrom(-420), { complaint: "Check-up · Paediatrics", diagnosis: "Well child" }),
];

const extras: Record<string, unknown> = {
  [DAMILOLA]: {
    nextAppointment: {
      at: daysFrom(12, 9),
      clinician: "Dr. Ngozi Eze",
      department: "Paediatrics",
      facility: "LUTH",
      status: "confirmed",
    },
    immunizations: { upToDate: 11, total: 12, due: 1 },
    currentMedications: 1,
    allergies: 1,
    latestResult: { name: "Malaria test", at: daysFrom(-50) },
    headCircumference: {
      unit: "cm",
      percentile: 50,
      points: [
        { ageMonths: 6, value: 44.5 },
        { ageMonths: 12, value: 47 },
        { ageMonths: 24, value: 48.6 },
        { ageMonths: 48, value: 49.4 },
        { ageMonths: 72, value: 50.2 },
      ],
      typical: { low: 48.5, high: 52 },
    },
  },
  [GRACE]: {
    nextAppointment: {
      at: daysFrom(10, 9),
      clinician: "Dr. Musa Ibrahim",
      department: "Cardiology",
      facility: "LUTH",
      status: "confirmed",
    },
    immunizations: null,
    currentMedications: 3,
    allergies: null,
    latestResult: { name: "Lipid profile", at: daysFrom(-28) },
    headCircumference: null,
  },
};

const cardiologist = {
  sqid: "staff-musa",
  firstname: "Musa",
  lastname: "Ibrahim",
  role: "doctor",
  specialization: "Cardiology",
};

const appointment = (sqid: string, at: string, staff: typeof paediatrician) => ({
  id: 900 + sqid.length,
  sqid,
  status: "confirmed",
  scheduled_time: at,
  type: "Follow-up",
  note: null,
  cancellation_reason: null,
  reschedule_reason: null,
  last_visited: null,
  closed_at: null,
  check_in_status: null,
  staff,
  facility_info: { ...luth, type: "hospital" },
});

/** What the real endpoints answer with `X-Acting-For: <hin>` for each person. */
export const otherRecords: Record<
  string,
  { name: string; summaries: unknown[]; appointments: ReturnType<typeof appointment>[] }
> = {
  [DAMILOLA]: {
    name: "Damilola Adeyemi",
    summaries: damilolaSummaries,
    appointments: [appointment("appt-dami", daysFrom(12, 9), paediatrician)],
  },
  // Once he shares it again with his parent (demo-people.ts).
  [seun.hin]: {
    name: `${seun.firstname} ${seun.lastname}`,
    summaries: [],
    appointments: [appointment("appt-seun", daysFrom(9, 11), cardiologist)],
  },
  [GRACE]: {
    name: "Grace Adeyemi",
    summaries: [],
    appointments: [appointment("appt-grace", daysFrom(10, 9), cardiologist)],
  },
};

export const patientProfileHandlers = [
  // TODO(api): pending data (src/features/patient/api/pending-profiles.ts).
  http.get(api("/api/pending/patient/profiles/:hin"), ({ params }) =>
    HttpResponse.json(
      extras[String(params.hin)] ?? {
        nextAppointment: null,
        immunizations: null,
        currentMedications: null,
        allergies: null,
        latestResult: null,
        headCircumference: null,
      },
    ),
  ),
];
