import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { rows } from "@/mocks/hospital-admin";

// What the doctor and nurse dashboards share, faked with the real API's paths and shapes (as
// staging returns them). The patient lists come from the admin's and front desk's mocks; one
// admission, or one closed check-in, is read from the admin's lists here.

const api = (path: string) => `${env.VITE_API_URL}${path}`;

const HOUR = 60 * 60_000;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

const raphael = {
  sqid: "staff-1",
  firstname: "Raphael",
  lastname: "Jonnas",
  role: "doctor",
  specialization: null,
};
const heritech = {
  sqid: "staff-3",
  firstname: "Heritech",
  lastname: "Riel",
  role: "nurse",
  specialization: null,
};

/** A visit's records, newest first, as `WorkflowRecordEvent`s. */
function recordsOf(visit: string) {
  return [
    {
      sqid: `${visit}-vitals`,
      record_type: "vital_signs",
      action: "create",
      created_at: hoursAgo(1),
      staff_info: heritech,
      record: {
        sqid: `${visit}-vitals-record`,
        created_at: hoursAgo(1),
        systolic: 120,
        diastolic: 80,
        blood_pressure: "120/80",
        temp: 36.8,
        heart_rate: 72,
        notes: "Comfortable, no distress.",
      },
    },
    {
      sqid: `${visit}-note`,
      record_type: "progress_note",
      action: "create",
      created_at: hoursAgo(20),
      staff_info: raphael,
      record: {
        sqid: `${visit}-note-record`,
        subjective: "Feels better this morning.",
        objective: "Afebrile, chest clear.",
        assessments: "Improving community-acquired pneumonia.",
        plan: "Continue antibiotics; review tomorrow.",
      },
    },
  ];
}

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

/** The record behind one of a visit's events (`{visit}-vitals`, `{visit}-note`), as the API sends it. */
function eventRecord(sqid: string) {
  const visit = sqid.replace(/-(vitals|note)$/, "");
  const event = recordsOf(visit).find((record) => record.sqid === sqid);
  return event && { ...event.record, created_at: event.created_at, staff_info: event.staff_info };
}

/** Yemi Ojo's medicines, as his care activity feed lists them (newest first). */
const drugEvents: Record<string, { sqid: string; created_at: string; record: object }[]> = {
  "5413700000000": [
    {
      sqid: "drug-event-1",
      created_at: new Date(Date.now() - 6 * 60 * 60_000).toISOString(),
      record: {
        type: "DrugRecord",
        name: "Amlodipine",
        strength: "10 mg",
        dose_form: "tablet",
        route: "oral",
        quantity: 1,
        unit: "tablet",
        frequency: "od",
        duration: { value: 30, rate: "days" },
        allergies: [],
        status: "dispensed",
      },
    },
    {
      sqid: "drug-event-2",
      created_at: new Date(Date.now() - 3 * 24 * 60 * 60_000).toISOString(),
      record: {
        type: "DrugRecord",
        name: "Paracetamol",
        strength: "1 g",
        dose_form: "tablet",
        route: "oral",
        quantity: 2,
        unit: "tablets",
        frequency: "tds",
        duration: { value: 5, rate: "days" },
        allergies: [],
        status: "pending",
      },
    },
  ],
};

export const clinicalHandlers = [
  // One admission, as the admitted or discharged list shows it.
  http.get(api("/api/hospital-ops/admissions/:sqid"), ({ params }) => {
    const admission = [...(rows.inpatient ?? []), ...(rows.inpatient_discharge ?? [])].find(
      ({ sqid }) => sqid === params.sqid,
    );
    if (admission) return HttpResponse.json(admission);
    // `/admissions/requests` is the admissions mock's.
    if (params.sqid === "requests") return undefined;
    return HttpResponse.json({ detail: "No Admission matches the given query." }, { status: 404 });
  }),
  // One closed check-in; open ones are the front desk's, the doctors' and the nurses' mocks'.
  http.get(api("/api/hospital-ops/check-ins/:sqid"), ({ params }) => {
    const closed = rows.outpatient_discharge?.find(({ sqid }) => sqid === params.sqid);
    return closed ? HttpResponse.json(closed) : undefined;
  }),
  // A patient's care activity (doctors only); here only medicines.
  http.get(api("/api/records/patients/:hin/events"), ({ params, request }) => {
    const events = (drugEvents[String(params.hin)] ?? []).map((event) => ({
      ...event,
      action: "created",
      workflow: "inpatient",
      staff_info: { firstname: "Raphael", lastname: "Jonnas", role: "doctor" },
    }));
    return HttpResponse.json(page(events, request));
  }),
  http.get(api("/api/records/admissions/:sqid/records"), ({ params, request }) =>
    HttpResponse.json(page(recordsOf(String(params.sqid)), request)),
  ),
  http.get(api("/api/records/check-ins/:sqid/records"), ({ params, request }) => {
    // The nurses' own assessments of a check-in are with their queue's mocks.
    if (new URL(request.url).searchParams.get("record_type") === "nursing_assessment") return;
    return HttpResponse.json(page(recordsOf(String(params.sqid)).slice(0, 1), request));
  }),
  http.get(api("/api/records/events/:sqid"), ({ params }) => {
    const drug = Object.values(drugEvents)
      .flat()
      .find((event) => event.sqid === params.sqid);
    if (drug) return HttpResponse.json(drug.record);
    const record = eventRecord(String(params.sqid));
    if (!record) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    return HttpResponse.json(record);
  }),
];
