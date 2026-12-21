import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { mockStaffRole } from "@/mocks/auth";
import { actingFor, notLinked } from "@/mocks/patient";

const api = (path: string) => `${env.VITE_API_URL}/api/messaging${path}`;

// Chats (backend PR 137), for the patient's side and for staff. The patient's side sees the chats
// of the patient `X-Acting-For` names; staff (on the hospital subdomain) see every chat, as if
// all were theirs or their unit's. Sending, reading, deleting and starting change them here
// until the page reloads (the patient and hospital subdomains keep their own copies).

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const daysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

type Facility = { sqid: string; name: string; type: string; city: string; state: string };
const abc: Facility = {
  sqid: "hosp-abc",
  name: "ABC Hospital",
  type: "hospital",
  city: "Ikeja",
  state: "Lagos",
};
const abcPharmacy: Facility = {
  sqid: "arm-abc-pharm",
  name: "ABC Hospital Pharmacy",
  type: "pharmacy",
  city: "Ikeja",
  state: "Lagos",
};
const abcLab: Facility = {
  sqid: "arm-abc-lab",
  name: "ABC Hospital Lab",
  type: "laboratory",
  city: "Ikeja",
  state: "Lagos",
};
const cityScan: Facility = {
  sqid: "rad-city",
  name: "City Radiology",
  type: "radiology",
  city: "Yaba",
  state: "Lagos",
};
const facilities = [abc, cityScan];
const units: Record<string, Facility[]> = {
  [abc.sqid]: [abc, abcPharmacy, abcLab],
  [cityScan.sqid]: [cityScan],
};
const basic = (facility: Facility) => ({
  sqid: facility.sqid,
  name: facility.name,
  type: facility.type,
});
const groupOf = (facility: Facility) =>
  Object.entries(units).find(([, all]) => all.includes(facility))?.[0] ?? facility.sqid;

type Staff = {
  sqid: string;
  firstname: string;
  lastname: string;
  role: string;
  specialization: string | null;
  unit: Facility;
};
const staff: Staff[] = [
  {
    sqid: "staff-okafor",
    firstname: "Adaeze",
    lastname: "Okafor",
    role: "doctor",
    specialization: "Internal Medicine",
    unit: abc,
  },
  {
    sqid: "staff-bello",
    firstname: "Tunde",
    lastname: "Bello",
    role: "doctor",
    specialization: "General Medicine",
    unit: abc,
  },
  {
    sqid: "staff-udo",
    firstname: "Grace",
    lastname: "Udo",
    role: "nurse",
    specialization: null,
    unit: abc,
  },
  {
    sqid: "staff-ade",
    firstname: "Kemi",
    lastname: "Ade",
    role: "pharmacist",
    specialization: null,
    unit: abcPharmacy,
  },
  {
    sqid: "staff-eze",
    firstname: "Obi",
    lastname: "Eze",
    role: "lab_scientist",
    specialization: null,
    unit: abcLab,
  },
  {
    sqid: "staff-lawal",
    firstname: "Sade",
    lastname: "Lawal",
    role: "radiologist",
    specialization: null,
    unit: cityScan,
  },
];
const unitInboxTypes = new Set(["pharmacy", "laboratory", "radiology"]);
const unitRoles: Record<string, string> = {
  pharmacy: "pharmacist",
  laboratory: "lab_scientist",
  radiology: "radiologist",
};

type Patient = { hin: string; firstname: string; lastname: string };
const me: Patient = { hin: "1234567890123", firstname: "Chinonso", lastname: "Okafor" };

type Message = {
  sqid: string;
  seq: number;
  client_id: string | null;
  body: string;
  is_deleted: boolean;
  created_at: string;
  /** "patient": the patient's side; otherwise the staff member's sqid. */
  from: string;
  /** Who on the patient's side typed it, when not the patient (a guardian or proxy). */
  typedBy?: string;
};
type Chat = {
  sqid: string;
  patient: Patient;
  staff: Staff | null;
  unit: Facility;
  messages: Message[];
  /** The highest seq each side has read. */
  readByPatient: number;
  readByStaff: number;
  left?: boolean;
};

let nextId = 100;
const message = (
  seq: number,
  from: string,
  body: string,
  at: string,
  typedBy?: string,
): Message => ({
  sqid: `msg-${nextId++}`,
  seq,
  client_id: null,
  body,
  is_deleted: false,
  created_at: at,
  from,
  typedBy,
});

const chats: Chat[] = [
  {
    sqid: "chat-okafor",
    patient: me,
    staff: staff[0]!,
    unit: abc,
    messages: [
      message(1, "patient", "Good morning doctor, my BP has been high this week.", daysAgo(1, 9)),
      message(
        2,
        "staff-okafor",
        "Thanks for letting me know. How high, and any headaches?",
        daysAgo(1, 11),
      ),
      message(3, "patient", "Around 150/95. A mild headache in the evenings.", daysAgo(1, 12)),
      message(4, "staff-okafor", "Please bring your BP log on Tuesday.", minutesAgo(120)),
    ],
    readByPatient: 3,
    readByStaff: 3,
  },
  {
    sqid: "chat-pharmacy",
    patient: me,
    staff: null,
    unit: abcPharmacy,
    messages: [
      message(1, "patient", "Is my amlodipine refill ready?", daysAgo(3, 14)),
      message(2, "staff-ade", "Yes, you can pick it up from 10am tomorrow.", daysAgo(3, 16)),
    ],
    readByPatient: 2,
    readByStaff: 1,
  },
  {
    sqid: "chat-bello",
    patient: me,
    staff: staff[1]!,
    unit: abc,
    messages: [
      message(1, "staff-bello", "Your results look fine. See you at your next visit.", daysAgo(12)),
    ],
    readByPatient: 1,
    readByStaff: 0,
    left: true,
  },
  {
    sqid: "chat-amaka",
    patient: { hin: "9876543210987", firstname: "Amaka", lastname: "Nwosu" },
    staff: staff[0]!,
    unit: abc,
    messages: [
      message(1, "patient", "Doctor, can I take paracetamol with my new drugs?", minutesAgo(25)),
    ],
    readByPatient: 1,
    readByStaff: 0,
  },
];

/** Staff use the hospital subdomain; the mock answers them as staff there. */
const isStaff = () =>
  mockStaffRole() !== null || window.location.hostname.split(".")[0] === "hospital";
/** The staff member a mock staff session speaks as. */
const meStaff = () =>
  staff.find((each) => each.role === (mockStaffRole() ?? "doctor")) ?? staff[0]!;

function senderInfo(msg: Message, chat: Chat) {
  if (msg.from === "patient") {
    const typed = msg.typedBy;
    return {
      firstname: typed ? typed.split(" ")[0] : chat.patient.firstname,
      lastname: typed ? typed.split(" ").slice(1).join(" ") : chat.patient.lastname,
      sent_for_patient: !!typed,
    };
  }
  const by = staff.find((each) => each.sqid === msg.from);
  return by
    ? {
        firstname: by.firstname,
        lastname: by.lastname,
        role: by.role,
        facility_info: basic(by.unit),
      }
    : {};
}

function messageJson(msg: Message, chat: Chat) {
  const staffSide = isStaff();
  return {
    sqid: msg.sqid,
    seq: msg.seq,
    client_id: msg.client_id,
    body: msg.is_deleted ? "" : msg.body,
    is_deleted: msg.is_deleted,
    created_at: msg.created_at,
    sent_by_me: staffSide ? msg.from === meStaff().sqid : msg.from === "patient" && !msg.typedBy,
    read_by_staff: msg.from === "patient" && msg.seq <= chat.readByStaff,
    sender_info: senderInfo(msg, chat),
  };
}

function chatJson(chat: Chat) {
  const last = chat.messages.at(-1);
  const read = isStaff() ? chat.readByStaff : chat.readByPatient;
  const theirs = (msg: Message) => (isStaff() ? msg.from === "patient" : msg.from !== "patient");
  const group = facilities.find((each) => each.sqid === groupOf(chat.unit)) ?? chat.unit;
  return {
    sqid: chat.sqid,
    kind: chat.staff ? "direct" : "facility",
    patient_info: chat.patient,
    staff_info: chat.staff && {
      sqid: chat.staff.sqid,
      firstname: chat.staff.firstname,
      lastname: chat.staff.lastname,
      role: chat.staff.role,
      specialization: chat.staff.specialization,
    },
    facility_info: basic(chat.unit),
    group_info: basic(group),
    last_message: last ? messageJson(last, chat) : null,
    last_message_at: last?.created_at ?? null,
    unread_count: chat.messages.filter((msg) => msg.seq > read && theirs(msg) && !msg.is_deleted)
      .length,
    can_reply: !chat.left,
  };
}

const pageOf = <T>(items: T[], url: URL, size = 10) => {
  const per = Math.min(100, Number(url.searchParams.get("size")) || size);
  const number = Number(url.searchParams.get("page")) || 1;
  const results = items.slice((number - 1) * per, number * per);
  return {
    count: items.length,
    next: number * per < items.length ? `?page=${number + 1}` : null,
    previous: null,
    results,
  };
};

/** The chats the caller can see, newest message first. */
function visible(request: Request) {
  if (isStaff()) return chats;
  const who = actingFor(request);
  return who ? chats.filter((chat) => chat.patient.hin === who.hin) : null;
}

/** A chat by id (any the mock knows: addressed by id, the API doesn't need `X-Acting-For`). */
const chatFor = (id: string) => chats.find((chat) => chat.sqid === id);

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });
const latest = (chat: Chat) => chat.messages.at(-1)?.created_at ?? "";

export const patientMessageHandlers = [
  http.get(api("/facilities"), ({ request }) => {
    if (isStaff()) return HttpResponse.json({ detail: "Patients only." }, { status: 403 });
    if (!actingFor(request)) return notLinked();
    return HttpResponse.json(pageOf(facilities, new URL(request.url)));
  }),
  http.get(api("/facilities/:id/roles"), ({ params }) => {
    const all = units[params.id as string];
    if (!all) return notFound();
    const rows = all.flatMap((unit) => {
      const roles = new Set(staff.filter((each) => each.unit === unit).map((each) => each.role));
      if (unitInboxTypes.has(unit.type)) roles.add(unitRoles[unit.type]!);
      return [...roles].map((role) => ({
        role,
        facility_info: basic(unit),
        unit_inbox: unitInboxTypes.has(unit.type),
      }));
    });
    return HttpResponse.json(rows);
  }),
  http.get(api("/facilities/:id/staff"), ({ params, request }) => {
    const all = units[params.id as string];
    if (!all) return notFound();
    const url = new URL(request.url);
    const role = url.searchParams.get("role");
    const people = staff
      .filter((each) => all.includes(each.unit) && (!role || each.role === role))
      .map((each) => ({
        sqid: each.sqid,
        firstname: each.firstname,
        lastname: each.lastname,
        role: each.role,
        specialization: each.specialization,
        facility_info: basic(each.unit),
      }));
    return HttpResponse.json(pageOf(people, url));
  }),

  http.get(api("/conversations"), ({ request }) => {
    const list = visible(request);
    if (!list) return notLinked();
    const sorted = [...list].sort((a, b) => latest(b).localeCompare(latest(a)));
    return HttpResponse.json(pageOf(sorted.map(chatJson), new URL(request.url)));
  }),
  http.post(api("/conversations"), async ({ request }) => {
    if (isStaff())
      return HttpResponse.json({ detail: "Only patients can start a chat." }, { status: 403 });
    const who = actingFor(request);
    if (!who) return notLinked();
    const body = (await request.json()) as { facility?: string; staff?: string };
    const unit = Object.values(units)
      .flat()
      .find((each) => each.sqid === body.facility);
    if (!unit)
      return HttpResponse.json(
        { facility: ["Choose a facility you've visited."] },
        { status: 400 },
      );
    const person = body.staff ? staff.find((each) => each.sqid === body.staff) : null;
    if (body.staff && !person)
      return HttpResponse.json({ staff: ["Not found at this facility."] }, { status: 400 });
    const existing = chats.find(
      (chat) =>
        chat.patient.hin === who.hin &&
        chat.unit === unit &&
        (chat.staff?.sqid ?? null) === (person?.sqid ?? null) &&
        !chat.left,
    );
    if (existing) return HttpResponse.json(chatJson(existing));
    const patient = who.own ? me : { hin: who.hin, firstname: "Dependant", lastname: "" };
    const chat: Chat = {
      sqid: `chat-${nextId++}`,
      patient,
      staff: person ?? null,
      unit,
      messages: [],
      readByPatient: 0,
      readByStaff: 0,
    };
    chats.push(chat);
    return HttpResponse.json(chatJson(chat), { status: 201 });
  }),
  http.get(api("/conversations/:id"), ({ params }) => {
    const chat = chatFor(params.id as string);
    return chat ? HttpResponse.json(chatJson(chat)) : notFound();
  }),
  http.get(api("/conversations/:id/messages"), ({ params, request }) => {
    const chat = chatFor(params.id as string);
    if (!chat) return notFound();
    const url = new URL(request.url);
    const after = Number(url.searchParams.get("after_seq") ?? 0);
    const newest = [...chat.messages]
      .filter((msg) => msg.seq > after)
      .sort((a, b) => b.seq - a.seq);
    return HttpResponse.json(
      pageOf(
        newest.map((msg) => messageJson(msg, chat)),
        url,
      ),
    );
  }),
  http.post(api("/conversations/:id/messages"), async ({ params, request }) => {
    const chat = chatFor(params.id as string);
    if (!chat) return notFound();
    if (chat.left)
      return HttpResponse.json({ detail: "This staff member has left." }, { status: 403 });
    const body = (await request.json()) as { client_id?: string; body?: string };
    const text = body.body?.trim() ?? "";
    if (!text || text.length > 2000)
      return HttpResponse.json({ body: ["Write 1 to 2,000 characters."] }, { status: 400 });
    const again = chat.messages.find((msg) => msg.client_id && msg.client_id === body.client_id);
    if (again) return HttpResponse.json(messageJson(again, chat));
    const msg = message(
      (chat.messages.at(-1)?.seq ?? 0) + 1,
      isStaff() ? meStaff().sqid : "patient",
      text,
      new Date().toISOString(),
    );
    msg.client_id = body.client_id ?? null;
    chat.messages.push(msg);
    if (isStaff()) chat.readByStaff = msg.seq;
    else chat.readByPatient = msg.seq;
    return HttpResponse.json(messageJson(msg, chat), { status: 201 });
  }),
  http.post(api("/conversations/:id/read"), async ({ params, request }) => {
    const chat = chatFor(params.id as string);
    if (!chat) return notFound();
    const { seq } = (await request.json()) as { seq: number };
    if (isStaff()) chat.readByStaff = Math.max(chat.readByStaff, seq);
    else chat.readByPatient = Math.max(chat.readByPatient, seq);
    return HttpResponse.json({ last_read_seq: isStaff() ? chat.readByStaff : chat.readByPatient });
  }),
  http.delete(api("/messages/:id"), ({ params }) => {
    for (const chat of chats) {
      const msg = chat.messages.find((each) => each.sqid === params.id);
      if (!msg) continue;
      msg.is_deleted = true;
      msg.body = "";
      return new HttpResponse(null, { status: 204 });
    }
    return notFound();
  }),
];
