import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { mockStaffRole } from "@/mocks/auth";

// The pages every staff dashboard shares, faked with the real API's paths and shapes (as staging
// returns them, snake_case and all), so the app's schemas are exercised against the real format.

const api = (path: string) => `${env.VITE_API_URL}${path}`;

const hospital = {
  name: "Lagos University Teaching Hospital",
  email: "admin@luth.example.com",
  sqid: "pm9XGQd",
  type: "hospital",
};

/** The hospital's active units (`GET /api/auth/facility/arms/active`), each with its own staff. */
export const arms = [
  { sqid: "arm-lab", type: "laboratory", name: "LUTH Laboratory", email: null, phone: "" },
  { sqid: "arm-rad", type: "radiology", name: "LUTH Radiology", email: null, phone: "" },
];
export const armStaff: Record<
  string,
  { sqid: string; firstname: string; lastname: string; role: string; specialization: string }[]
> = {
  "arm-lab": [
    {
      sqid: "staff-lab-1",
      firstname: "Kemi",
      lastname: "Adebola",
      role: "lab_scientist",
      specialization: "",
    },
  ],
  "arm-rad": [
    {
      sqid: "staff-rad-1",
      firstname: "Obi",
      lastname: "Nwankwo",
      role: "radiologist",
      specialization: "",
    },
  ],
};

/** The hospital's look, which the admin can change; every dashboard's profile shows it. */
export const hospitalTheme = {
  theme_color: null,
  profile_image: null as string | null,
  bg_image: null as string | null,
  name: hospital.name,
};

/**
 * Who's signed in, per dashboard. In the browser the request's referrer says which dashboard is
 * asking; in tests there's none, so it's the receptionist.
 */
const people = {
  receptionist: ["y4vRDgE", "Kemi", "Adewale", "receptionist", "female"],
  radiologist: ["o4AjeJt", "Emeka", "Obi", "radiologist", "male"],
  "lab-scientist": ["h9b7ulb", "Emeka", "Obi", "lab_scientist", "male"],
  admin: ["t1sDDoW", "Folake", "Adeyemi", "doctor", "female"],
  pharmacy: ["9mPhRm1", "Amaka", "Eze", "pharmacist", "female"],
  doctor: ["staff-1", "Raphael", "Jonnas", "doctor", "male"],
  nurse: ["staff-3", "Heritech", "Riel", "nurse", "female"],
} as const;
type Dashboard = keyof typeof people;

const accounts = Object.fromEntries(
  Object.entries(people).map(([dashboard, [sqid, firstname, lastname, role, gender]]) => [
    dashboard,
    {
      sqid,
      firstname,
      lastname,
      phone_num: "09000000090",
      role,
      email: `${firstname}.${lastname}@luth.example.com`.toLowerCase(),
      gender,
      is_active: true,
    },
  ]),
) as Record<Dashboard, StaffAccount>;

type StaffAccount = {
  sqid: string;
  firstname: string;
  lastname: string;
  phone_num: string;
  role: string;
  email: string;
  gender: string;
  is_active: boolean;
};

/** The dashboard the request comes from, if its referrer says. */
function dashboardOf(request: Request) {
  const match =
    /\/(radiologist|lab-scientist|admin|receptionist|pharmacy|doctor|nurse)(?:[/?#]|$)/.exec(
      request.referrer ? new URL(request.referrer).pathname : "",
    );
  return match?.[1] as Dashboard | undefined;
}

function accountFor(request: Request): StaffAccount {
  return accounts[dashboardOf(request) ?? "receptionist"];
}

/** `GET /api/auth/staff/profile` as the API returns it. */
function profileOf(account: StaffAccount) {
  return {
    staff_info: {
      ...account,
      // The role logged in with (nurse@…, lab@…), so each dashboard shows its own.
      role: mockStaffRole() ?? account.role,
      is_admin: isAdmin(account.sqid),
    },
    hospital_info: hospital,
    hospital_theme: hospitalTheme,
  };
}

/** The hospital's team (besides whoever is signed in), which the admin can add to and remove from. */
export const colleagues: StaffAccount[] = (
  [
    ["Raphael", "Jonnas", "doctor", "male", true],
    ["Sarah", "Adeyemi", "doctor", "female", true],
    ["Heritech", "Riel", "nurse", "female", true],
    ["Ibrahim", "Sani", "nurse", "male", true],
    ["Tola", "Bello", "lab_scientist", "female", true],
    ["Emeka", "Obi", "radiologist", "male", true],
    ["Fola", "Tola", "radiographer", "male", false],
    ["Amaka", "Eze", "pharmacist", "female", true],
    ["Chidi", "Okafor", "nurse", "male", true],
    ["Grace", "Effiong", "doctor", "female", true],
    ["Yemi", "Ojo", "lab_scientist", "male", true],
  ] as const
).map(([firstname, lastname, role, gender, isActive], index) => ({
  sqid: `staff-${index + 1}`,
  firstname,
  lastname,
  phone_num: `0803${String(1_000_000 + index * 137).padStart(7, "0")}`,
  role,
  email: `${firstname}.${lastname}@luth.example.com`.toLowerCase(),
  gender,
  is_active: isActive,
}));

const DAY = 24 * 60 * 60_000;

/** The hospital's admins: the signed-in admin and Grace Effiong. */
const adminIds = new Set(["t1sDDoW", "staff-10"]);

/** Specializations on record; everyone else has none (`""`, as the API sends it). */
const specializations: Record<string, string> = {
  "staff-1": "Cardiology",
  "staff-2": "Paediatrics",
  "staff-10": "General Medicine",
};

/** The signed-in admin's own account, who added most of the team. */
const addedByAdmin = {
  firstname: "Folake",
  lastname: "Adeyemi",
  email: "folake.adeyemi@luth.example.com",
};

/**
 * When a member joined and who added them, by their place in the team (`-1` for whoever is signed
 * in): the first was added before that was recorded, and one by a DH admin, who has no name.
 */
export function joinedInfo(index: number) {
  return {
    joined_at: new Date(Date.now() - (index < 0 ? 400 : 30 + index * 23) * DAY).toISOString(),
    added_by_info:
      index <= 0
        ? null
        : index === 4
          ? { firstname: null, lastname: null, email: "support@docuhealth.example.com" }
          : addedByAdmin,
  };
}

/** Whether a member is one of the hospital's admins. */
export const isAdmin = (sqid: string) => adminIds.has(sqid);

/** `StaffListItem`, a row of `GET /api/auth/staff`. */
const listRow = (member: StaffAccount, index: number) => ({
  ...member,
  is_admin: isAdmin(member.sqid),
  specialization: specializations[member.sqid] ?? "",
  ...joinedInfo(index),
});

/** `days` from today at `time` ("09:30"), as an ISO string. */
function at(days: number, time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const date = new Date(Date.now() + days * DAY);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

const appointments = (
  [
    [0, "10:00", "Daniel", "Martins", "consultation", "confirmed"],
    [0, "11:30", "Blessing", "Okoi", "follow_up", "pending"],
    [0, "08:00", "Ibrahim", "Lawal", "consultation", "completed"],
    [1, "09:00", "Olumide", "Ajayi", "consultation", "pending"],
    [3, "14:00", "Fatima", "Bello", "review", "confirmed"],
    [-1, "10:00", "Chinonso", "Okafor", "consultation", "completed"],
    [-4, "12:00", "Amina", "Yusuf", "follow_up", "cancelled"],
    // An older booking with no staff member: closing it is the API's 500.
    [2, "09:30", "Grace", "Okon", "consultation", "confirmed"],
  ] as const
).map(([days, time, firstname, lastname, type, status], index) => ({
  id: 300 + index,
  sqid: `appointment-${index + 1}`,
  status: status as string,
  scheduled_time: at(days, time),
  staff: (firstname === "Grace"
    ? null
    : { sqid: "staff-1", firstname: "Raphael", lastname: "Jonnas", role: "doctor" }) as {
    sqid: string;
    firstname: string;
    lastname: string;
    role: string;
  } | null,
  patient: {
    firstname,
    lastname,
    middlename: null,
    hin: String(3_379_185_230_273 + index * 9_117),
    phone_num: `+23480${String(12_345_678 + index).slice(0, 8)}`,
  },
  last_visited: null,
  note: null as string | null,
  type: type as string | null,
  hospital_info: hospital,
  closed_at: status === "completed" ? at(days, "13:00") : null,
  closed_by_info: null as null | {
    sqid: string;
    firstname: string;
    lastname: string;
    role: string;
  },
}));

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

function inTimeframe(scheduled: string, timeframe: string | null) {
  const day = new Date(scheduled).toDateString();
  const today = new Date().toDateString();
  if (timeframe === "today") return day === today;
  if (timeframe === "upcoming") return new Date(scheduled) > new Date() && day !== today;
  return new Date(scheduled) < new Date() && day !== today;
}

/** Appointments nurses have given to a doctor, by who gave them: they leave the nurse's list. */
const handedOver = new Map<string, string>();

function listAppointments({ request }: { request: Request }) {
  const params = new URL(request.url).searchParams;
  const timeframe = params.get("timeframe");
  // As the API does: a plain string, not a list, and no `tomorrow` here.
  if (!timeframe || !["today", "upcoming", "history"].includes(timeframe)) {
    return HttpResponse.json({ timeframe: "This query parameter is required." }, { status: 400 });
  }
  const me = accountFor(request);
  const search = params.get("search")?.toLowerCase() ?? "";
  const patient = params.get("patient");
  const from = params.get("scheduled_time_gte");
  const to = params.get("scheduled_time_lte");
  const matching = appointments.filter(
    (appointment) =>
      handedOver.get(appointment.sqid) !== me.sqid &&
      inTimeframe(appointment.scheduled_time, timeframe) &&
      (!patient || appointment.patient.hin === patient) &&
      // The patient's name, HIN or phone (or email, which the mock doesn't have).
      (!search ||
        [
          `${appointment.patient.firstname} ${appointment.patient.lastname}`,
          appointment.patient.hin,
          appointment.patient.phone_num,
        ].some((value) => value.toLowerCase().includes(search))) &&
      (!from || appointment.scheduled_time >= from) &&
      (!to || appointment.scheduled_time <= to),
  );
  return HttpResponse.json(page(matching, request));
}

const notFound = () =>
  HttpResponse.json({ detail: "No Appointment matches the given query." }, { status: 404 });

/** Codes the mock always rejects, to try the error path. */
const WRONG_CODE = "000000";
/** A new sign-in phone waiting for its code. */
let pendingPhone: string | null = null;

export const staffHandlers = [
  http.get(api("/api/auth/facility/arms/active"), () =>
    HttpResponse.json({ count: arms.length, next: null, previous: null, results: arms }),
  ),
  // A unit's own staff (the hospitals' lists are src/mocks/patient-appointments.ts's).
  http.get(api("/api/auth/facilities/:sqid/staff"), ({ params }) => {
    const staff = armStaff[String(params.sqid)];
    if (!staff) return undefined;
    return HttpResponse.json({ count: staff.length, next: null, previous: null, results: staff });
  }),
  http.get(api("/api/auth/staff/profile"), ({ request }) =>
    HttpResponse.json(profileOf(accountFor(request))),
  ),
  http.patch(api("/api/auth/staff/profile/update"), async ({ request }) => {
    const me = accountFor(request);
    const body = (await request.json()) as Partial<StaffAccount>;
    Object.assign(me, {
      firstname: body.firstname ?? me.firstname,
      lastname: body.lastname ?? me.lastname,
      phone_num: body.phone_num ?? me.phone_num,
    });
    return HttpResponse.json(body);
  }),
  // Changing the sign-in email or phone needs the password (16 Dec handoff). "wrong-password" is
  // refused; a phone ending 9999 is held by another account.
  http.post(api("/api/auth/email/send-otp"), async ({ request }) => {
    const { new_email, password } = (await request.json()) as {
      new_email: string;
      password?: string;
    };
    if (!password)
      return HttpResponse.json({ password: ["This field is required."] }, { status: 400 });
    if (password === "wrong-password") {
      return HttpResponse.json({ password: ["Incorrect password."] }, { status: 400 });
    }
    pendingEmail = new_email;
    return HttpResponse.json({ new_email });
  }),
  http.post(api("/api/auth/phone/send-otp"), async ({ request }) => {
    const { new_phone, password } = (await request.json()) as {
      new_phone: string;
      password?: string;
    };
    if (!password)
      return HttpResponse.json({ password: ["This field is required."] }, { status: 400 });
    if (password === "wrong-password") {
      return HttpResponse.json({ password: ["Incorrect password."] }, { status: 400 });
    }
    if (new_phone.replace(/\D/g, "").endsWith("9999")) {
      return HttpResponse.json(
        { new_phone: ["This phone number cannot be used. Try another one."] },
        { status: 400 },
      );
    }
    pendingPhone = new_phone;
    return HttpResponse.json({ new_phone });
  }),
  http.patch(api("/api/auth/phone/verify-otp"), async ({ request }) => {
    const { otp } = (await request.json()) as { otp: string };
    if (otp === WRONG_CODE || !pendingPhone) {
      return HttpResponse.json({ code: ["Invalid OTP"] }, { status: 400 });
    }
    pendingPhone = null;
    return HttpResponse.json({ otp });
  }),
  http.patch(api("/api/auth/email/verify-otp"), async ({ request }) => {
    const me = accountFor(request);
    const { otp } = (await request.json()) as { otp: string };
    if (otp === WRONG_CODE || !pendingEmail) {
      return HttpResponse.json({ code: ["Invalid OTP"] }, { status: 400 });
    }
    me.email = pendingEmail;
    pendingEmail = null;
    return HttpResponse.json({ otp });
  }),
  http.patch(api("/api/auth/password"), async ({ request }) => {
    const { old_password } = (await request.json()) as { old_password: string };
    if (old_password === "wrong-password") {
      return HttpResponse.json({ old_password: ["Wrong password."] }, { status: 400 });
    }
    return HttpResponse.json({ detail: "Password updated." });
  }),
  http.get(api("/api/auth/staff"), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const search = params.get("search")?.toLowerCase() ?? "";
    const role = params.get("role");
    const active = params.get("is_active");
    const admin = params.get("is_admin");
    const matching = [accountFor(request), ...colleagues]
      .map((member, index) => listRow(member, index - 1))
      .filter(
        (member) =>
          (!role || member.role === role) &&
          (active === null || String(member.is_active) === active) &&
          (admin === null || String(member.is_admin) === admin) &&
          // First name, last name or email.
          (!search ||
            [member.firstname, member.lastname, member.email].some((value) =>
              value.toLowerCase().includes(search),
            )),
      );
    return HttpResponse.json(page(matching, request));
  }),
  http.get(api("/api/hospital-ops/appointments/staff"), listAppointments),
  // A lab's and a radiology unit's staff have their unit's own routes, with the same shapes.
  http.get(api("/api/lab/appointments/staff"), listAppointments),
  http.get(api("/api/radiology/appointments/staff"), listAppointments),
  // A lab's or radiology unit's own booking (BookUnitAppointmentWrite): no facility, it's theirs;
  // `staff` is optional, and without it the appointment waits to be confirmed with someone.
  http.post(api("/api/:unit/appointments/book"), async ({ params, request }) => {
    if (params.unit !== "lab" && params.unit !== "radiology") return undefined;
    const body = (await request.json()) as {
      patient?: string;
      staff?: string | null;
      type?: string | null;
      note?: string | null;
      scheduled_time?: string;
    };
    const missing = (["patient", "scheduled_time"] as const).filter((key) => !body[key]);
    if (missing.length > 0) {
      return HttpResponse.json(
        Object.fromEntries(missing.map((key) => [key, ["This field is required."]])),
        { status: 400 },
      );
    }
    const me = accountFor(request);
    const withMe = body.staff === me.sqid;
    appointments.push({
      id: 300 + appointments.length,
      sqid: `appointment-${appointments.length + 1}`,
      status: withMe ? "confirmed" : "pending",
      scheduled_time: body.scheduled_time,
      staff: body.staff
        ? { sqid: me.sqid, firstname: me.firstname, lastname: me.lastname, role: me.role }
        : null,
      patient: {
        firstname: "Booked",
        lastname: "Patient",
        middlename: null,
        hin: body.patient,
        phone_num: null,
      },
      last_visited: null,
      note: body.note ?? null,
      type: body.type ?? null,
      hospital_info: hospital,
      check_in_status: null,
      closed_at: null,
      closed_by_info: null,
    } as unknown as (typeof appointments)[number]);
    return HttpResponse.json(
      {
        patient: body.patient,
        staff: body.staff ?? null,
        type: body.type,
        note: body.note,
        scheduled_time: body.scheduled_time,
      },
      { status: 201 },
    );
  }),
  // Every field is optional; once given to a doctor, it leaves the nurse's list (a second call
  // from them is a 404).
  http.patch(api("/api/hospital-ops/appointments/:sqid/assign"), async ({ params, request }) => {
    const me = accountFor(request);
    const appointment = appointments.find(({ sqid }) => sqid === params.sqid);
    if (!appointment || handedOver.get(appointment.sqid) === me.sqid) return notFound();
    const body = (await request.json()) as {
      doctor_id?: string;
      scheduled_time?: string;
      note?: string | null;
      type?: string | null;
    };
    if (body.doctor_id) {
      const doctor = colleagues.find(({ sqid }) => sqid === body.doctor_id);
      if (!doctor) {
        return HttpResponse.json(
          { doctor_id: [`Object with sqid=${body.doctor_id} does not exist.`] },
          { status: 400 },
        );
      }
      if (doctor.role !== "doctor" || !doctor.is_active) {
        return HttpResponse.json(
          { doctor_id: ["Doctor not found at this hospital."] },
          { status: 400 },
        );
      }
      appointment.staff = {
        sqid: doctor.sqid,
        firstname: doctor.firstname,
        lastname: doctor.lastname,
        role: doctor.role,
      };
      handedOver.set(appointment.sqid, me.sqid);
    }
    if (body.scheduled_time) appointment.scheduled_time = body.scheduled_time;
    if ("note" in body) appointment.note = body.note ?? null;
    if ("type" in body) appointment.type = body.type ?? null;
    return HttpResponse.json({
      note: appointment.note,
      type: appointment.type,
      scheduled_time: appointment.scheduled_time,
    });
  }),
  // A hospital appointment has no close since the 15 Dec handoff: checking in completes it.
  http.post(api("/api/hospital-ops/appointments/:sqid/close"), () =>
    HttpResponse.json({ detail: "Not found." }, { status: 404 }),
  ),
  // A lab's or radiology unit's: only a confirmed one, booked with someone of the caller's role.
  // In tests no dashboard is asking, so anyone may close any appointment there.
  http.post(api("/api/:unit/appointments/:sqid/close"), ({ params, request }) => {
    if (params.unit !== "lab" && params.unit !== "radiology") return undefined;
    const me = accountFor(request);
    const appointment = appointments.find(({ sqid }) => sqid === params.sqid);
    if (!appointment) return notFound();
    if (appointment.status === "pending" || !appointment.staff) {
      return HttpResponse.json(
        { appointment: ["Only a confirmed appointment with a staff member can be closed."] },
        { status: 400 },
      );
    }
    if (appointment.status === "completed") {
      return HttpResponse.json(
        { appointment: ["This appointment is already closed."] },
        { status: 400 },
      );
    }
    if (appointment.status === "cancelled") {
      return HttpResponse.json(
        { appointment: ["A cancelled appointment cannot be closed"] },
        { status: 400 },
      );
    }
    if (dashboardOf(request) && appointment.staff.role !== me.role) {
      return HttpResponse.json(
        { detail: "Only staff of the same role can close this appointment." },
        { status: 403 },
      );
    }
    Object.assign(appointment, {
      status: "completed",
      closed_at: new Date().toISOString(),
      closed_by_info: {
        sqid: me.sqid,
        firstname: me.firstname,
        lastname: me.lastname,
        role: me.role,
      },
    });
    return HttpResponse.json({ detail: "Appointment closed successfully." });
  }),
];

let pendingEmail: string | null = null;
