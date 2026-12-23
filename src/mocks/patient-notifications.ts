import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { actingFor, myAppointments, notLinked } from "@/mocks/patient";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

// The patient's notifications as the backend serves them (notifications handoff, 8 Dec): the
// inbox, the unread count, marking read, registering this browser for pushes, the notification
// settings, and the four records a notification opens. Changes last until the page reloads.
// `POST /api/__mock__/notifications/push` stands in for a push in dev: the console's
// `docuhealthPush("lab_result_ready")` adds a row here and shows it as a push would.

const PATIENT = "Chinonso Okafor";
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

type Row = {
  sqid: string;
  event: string;
  category: "clinical" | "appointments" | "financial" | "security";
  title: string;
  body: string;
  target_type: string;
  target_id: string;
  patient_hin: string;
  created_at: string;
  read_at: string | null;
};

const row = (
  sqid: string,
  minutesAgo: number,
  fields: Omit<Row, "sqid" | "created_at" | "read_at" | "patient_hin" | "body"> & {
    text: string;
  },
  read = false,
  // Whose record it's about: the patient's own unless it's their son Damilola's.
  whose: { name: string; hin: string } = { name: PATIENT, hin: "1234567890123" },
): Row => {
  const { text, ...rest } = fields;
  return {
    sqid,
    ...rest,
    body: `${whose.name}: ${text}`,
    patient_hin: whose.hin,
    created_at: ago(minutesAgo),
    read_at: read ? ago(minutesAgo - 1) : null,
  };
};

/** What each event says, and what it opens (as `docuhealthPush()` makes them too). */
type Made = Omit<Row, "sqid" | "created_at" | "read_at" | "patient_hin">;

const labResultReady = (): Made => ({
  event: "lab_result_ready",
  category: "clinical",
  title: "Test result available",
  body: `${PATIENT}: Your Full Blood Count result from ABC Hospital is available.`,
  target_type: "lab_result",
  target_id: "lab-item-fbc",
});

const events: Record<string, () => Made> = {
  lab_result_ready: labResultReady,
  scan_result_ready: () => ({
    event: "scan_result_ready",
    category: "clinical",
    title: "Scan result available",
    body: `${PATIENT}: Your Chest X-ray result from ABC Hospital is available.`,
    target_type: "scan_result",
    target_id: "scan-item-chest",
  }),
  appointment_confirmed: () => ({
    event: "appointment_confirmed",
    category: "appointments",
    title: "Appointment confirmed",
    body: `${PATIENT}: Your appointment with Dr. Isaac Adeyemi at ABC Hospital is confirmed.`,
    target_type: "appointment",
    target_id: "appt-1",
  }),
  new_medical_record: () => ({
    event: "new_medical_record",
    category: "clinical",
    title: "New consultation note",
    body: `${PATIENT}: A consultation note was added at ABC Hospital.`,
    target_type: "soap_note",
    target_id: "soap-note-1",
  }),
  support_ticket_resolved: () => ({
    event: "support_ticket_resolved",
    category: "security",
    title: "Your report is resolved",
    body: `${PATIENT}: DocuHealth has answered your report about unexpected access.`,
    target_type: "support_ticket",
    target_id: "ticket-access",
  }),
  payment_failed: () => ({
    event: "payment_failed",
    category: "financial",
    title: "Payment failed",
    body: `${PATIENT}: Your payment for the Family plan failed.`,
    target_type: "billing",
    target_id: "",
  }),
};

const DAMILOLA = { name: "Damilola Adeyemi", hin: "55120934" };

let notifications: Row[] = [
  row(
    "n-dami-lab",
    5,
    {
      event: "lab_result_ready",
      category: "clinical",
      title: "Test result available",
      text: "Damilola's Malaria Parasite test result from LUTH is available.",
      target_type: "lab_result",
      target_id: "lab-item-dami",
    },
    false,
    DAMILOLA,
  ),
  row("n-lab", 15, {
    event: "lab_result_ready",
    category: "clinical",
    title: "Test result available",
    text: "Your Full Blood Count result from ABC Hospital is available.",
    target_type: "lab_result",
    target_id: "lab-item-fbc",
  }),
  row("n-appt", 60, {
    event: "appointment_confirmed",
    category: "appointments",
    title: "Appointment confirmed",
    text: "Your appointment with Dr. Isaac Adeyemi at ABC Hospital is confirmed.",
    target_type: "appointment",
    target_id: "appt-1",
  }),
  row("n-report", 60 * 20, {
    event: "support_ticket_under_review",
    category: "clinical",
    title: "Your report is being looked into",
    text: "ABC Hospital is looking into your report about Lipid profile.",
    target_type: "support_ticket",
    target_id: "ticket-lipid",
  }),
  row(
    "n-note",
    60 * 26,
    {
      event: "new_medical_record",
      category: "clinical",
      title: "New consultation note",
      text: "A consultation note was added at ABC Hospital.",
      target_type: "soap_note",
      target_id: "soap-note-1",
    },
    true,
  ),
  row(
    "n-discharge",
    60 * 30,
    {
      event: "new_medical_record",
      category: "clinical",
      title: "Discharge summary added",
      text: "A discharge summary was added at LUTH.",
      target_type: "inpatient_discharge",
      target_id: "discharge-1",
    },
    true,
  ),
  row(
    "n-pay",
    60 * 50,
    {
      event: "payment_failed",
      category: "financial",
      title: "Payment failed",
      text: "Your payment for the Family plan failed.",
      target_type: "billing",
      target_id: "",
    },
    true,
  ),
];

/** The notification settings a patient has, as `GET /api/auth/settings` lists them. */
const defaults: Record<string, boolean> = {
  "notifications.channel.email": true,
  "notifications.channel.push": true,
  "notifications.channel.sms": false,
  "notifications.event.appointment_cancelled": true,
  "notifications.event.appointment_rescheduled": true,
  "notifications.event.diagnostic_result_ready": true,
  "notifications.event.new_medical_record": true,
  "notifications.event.record_updated": true,
};
let chosen: Record<string, boolean> = {};

const settingsList = () =>
  Object.keys(defaults)
    .toSorted()
    .map((key) => ({
      key,
      value: key in chosen ? chosen[key] : defaults[key],
      default: defaults[key],
      allowed_values: [true, false],
      is_set: key in chosen,
    }));

/** Whose each record is, when it isn't the signed-in patient's own. */
const recordOwners: Record<string, string> = { "lab-item-dami": DAMILOLA.hin };

/** The records a notification opens, by id. */
const records: Record<string, unknown> = {
  // Sent to the lab, not yet accepted by a doctor: no result yet (19 Dec handoff).
  "lab-item-waiting": {
    sqid: "lab-item-waiting",
    order_sqid: "lab-order-waiting",
    test_info: { name: "Lipid Profile" },
    status: "result_sent_to_doctor",
    specimen_collected_at: ago(60 * 2),
    rejection_reason: null,
    result_info: null,
  },
  "lab-item-dami": {
    sqid: "lab-item-dami",
    order_sqid: "lab-order-dami",
    test_info: { name: "Malaria Parasite" },
    status: "result_accepted_by_doctor",
    specimen_collected_at: ago(60 * 3),
    rejection_reason: null,
    result_info: {
      interpretation: "No malaria parasites seen.",
      comments: null,
      parameters_info: [
        { value: "Negative", parameter_info: { name: "Malaria parasite", unit: "" } },
      ],
    },
  },
  "lab-item-fbc": {
    sqid: "lab-item-fbc",
    order_sqid: "lab-order-1",
    test_info: { name: "Full Blood Count" },
    status: "result_accepted_by_doctor",
    specimen_collected_at: ago(60 * 24),
    rejection_reason: null,
    result_info: {
      interpretation: "Mild anaemia; otherwise normal.",
      comments: null,
      parameters_info: [
        { value: "11.2", parameter_info: { name: "Haemoglobin", unit: "g/dL" } },
        { value: "6.8", parameter_info: { name: "White cell count", unit: "×10⁹/L" } },
        { value: "245", parameter_info: { name: "Platelets", unit: "×10⁹/L" } },
      ],
    },
  },
  "scan-item-chest": {
    sqid: "scan-item-chest",
    scan_info: { name: "Chest X-ray" },
    status: "completed",
    rejection_reason: null,
    result_info: {
      clinical_indication: "Persistent cough for three weeks.",
      findings: ["Clear lung fields.", "Normal heart size."],
      impression: ["No acute abnormality."],
      recommendation: [],
      extra_comment: null,
      reporter_name: "Dr. Emeka Obi",
      reported_at: ago(60 * 5),
    },
  },
  "soap-note-1": {
    sqid: "soap-note-1",
    created_at: ago(60 * 26),
    staff_info: { firstname: "Isaac", lastname: "Adeyemi", role: "doctor" },
    hospital_info: { name: "ABC Hospital" },
    chief_complaint: "Headache for three days",
    history_of_complain: "Worse in the evenings; no fever.",
    primary_diagnosis: "Tension headache",
    differential_diagnosis: "Migraine",
    treatment_plan: ["Paracetamol 1 g as needed", "Rest and fluids"],
    care_instructions: ["Come back if it lasts another week"],
    patient_education: "Take breaks from screens.",
    additional_notes: [
      { sqid: "added-1", note: "Blood pressure normal on recheck.", created_at: ago(60 * 25) },
    ],
  },
  "discharge-1": {
    sqid: "discharge-1",
    follow_up_clinic: "Medical outpatients, LUTH",
    follow_up_date: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
    follow_up_time: "10:00:00",
    follow_up_instructions: "Bring your medicines with you.",
    discharged_by_info: { firstname: "Raphael", lastname: "Jonnas", role: "doctor" },
    created_at: ago(60 * 30),
  },
};

/** A record by id, for whoever `X-Acting-For` names (the patient themself without it). */
const byId = (sqid: unknown, request: Request) => {
  const who = actingFor(request);
  if (!who) return notLinked();
  const id = String(sqid);
  const found = records[id];
  return found && (recordOwners[id] ?? null) === (who.own ? null : who.hin)
    ? HttpResponse.json(found)
    : HttpResponse.json({ detail: "Not found." }, { status: 404 });
};

const devices = new Map<string, { sqid: string; platform: string }>();

export const patientNotificationHandlers = [
  http.get(api("/api/notifications/unread-count"), () =>
    HttpResponse.json({ unread: notifications.filter((item) => !item.read_at).length }),
  ),
  http.get(api("/api/notifications"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const category = params.get("category");
    if (category && !["clinical", "appointments", "financial", "security"].includes(category)) {
      return HttpResponse.json({ category: ["Not a valid choice."] }, { status: 400 });
    }
    const page = Number(params.get("page") ?? 1);
    const size = Math.min(Number(params.get("size") ?? 10), 100);
    const matching = notifications
      .filter((item) => !category || item.category === category)
      .toSorted((a, b) => b.created_at.localeCompare(a.created_at));
    return HttpResponse.json({
      count: matching.length,
      next: null,
      previous: null,
      results: matching.slice((page - 1) * size, page * size),
    });
  }),
  http.post(api("/api/notifications/read-all"), () => {
    const now = new Date().toISOString();
    notifications = notifications.map((item) => ({ ...item, read_at: item.read_at ?? now }));
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(api("/api/notifications/devices/register"), async ({ request }) => {
    const { token, platform } = (await request.json()) as { token: string; platform: string };
    const device = devices.get(token) ?? { sqid: `device-${devices.size + 1}`, platform };
    devices.set(token, device);
    return HttpResponse.json({
      ...device,
      is_active: true,
      last_seen_at: new Date().toISOString(),
    });
  }),
  http.post(api("/api/notifications/devices/remove"), async ({ request }) => {
    const { token } = (await request.json()) as { token: string };
    if (!devices.delete(token)) {
      return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    }
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(api("/api/notifications/:sqid/read"), ({ params }) => {
    const item = notifications.find((each) => each.sqid === params.sqid);
    if (!item) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    item.read_at ??= new Date().toISOString();
    return HttpResponse.json(item);
  }),

  http.get(api("/api/auth/settings"), () => HttpResponse.json(settingsList())),
  http.patch(api("/api/auth/settings/update"), async ({ request }) => {
    const { settings } = (await request.json()) as { settings: Record<string, unknown> };
    // All or nothing, as the API does.
    for (const [key, value] of Object.entries(settings)) {
      if (!(key in defaults) || typeof value !== "boolean") {
        return HttpResponse.json(
          { settings: [`${key}: not a setting you can change.`] },
          {
            status: 400,
          },
        );
      }
    }
    chosen = { ...chosen, ...(settings as Record<string, boolean>) };
    return HttpResponse.json(settingsList());
  }),
  http.post(api("/api/auth/settings/reset"), () => {
    chosen = {};
    return HttpResponse.json(settingsList());
  }),

  http.get(api("/api/lab/test-order-items/mine/:sqid"), ({ params, request }) =>
    byId(params.sqid, request),
  ),
  http.get(api("/api/radiology/orders/items/mine/:sqid"), ({ params, request }) =>
    byId(params.sqid, request),
  ),
  http.get(api("/api/records/soap-notes/mine/:sqid"), ({ params, request }) =>
    byId(params.sqid, request),
  ),
  http.get(api("/api/records/discharge-forms/mine/:sqid"), ({ params, request }) =>
    byId(params.sqid, request),
  ),
  http.get(api("/api/hospital-ops/appointments/mine/:sqid"), ({ params, request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const list = who.own ? myAppointments : who.appointments;
    const found = list.find((appointment) => appointment.sqid === params.sqid);
    if (!found) return HttpResponse.json({ detail: "Not found." }, { status: 404 });
    return HttpResponse.json(found);
  }),

  // Dev only: a stand-in for a push (see the top of this file).
  http.post(api("/api/__mock__/notifications/push"), async ({ request }) => {
    const { event } = (await request.json()) as { event: string };
    const make = events[event] ?? labResultReady;
    const made = make();
    const sqid = `n-${Date.now()}`;
    notifications = [
      {
        ...made,
        sqid,
        patient_hin: "1234567890123",
        created_at: new Date().toISOString(),
        read_at: null,
      },
      ...notifications,
    ];
    return HttpResponse.json({
      title: made.title,
      type: made.target_type,
      id: made.target_id,
      notificationId: sqid,
    });
  }),
];
