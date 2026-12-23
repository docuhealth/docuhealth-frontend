import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { chinonso, demoLogins, upgrades } from "@/mocks/demo-people";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

/**
 * Login scenarios, picked by the email's first part (`wrong@…`, `nin@…`). Any other email logs in
 * as a patient on the patient site, or a doctor with admin access on the hospital site.
 */
const staffScenarios: Record<string, { role: string; isAdmin: boolean; firstLogin?: boolean }> = {
  reception: { role: "receptionist", isAdmin: false },
  radiology: { role: "radiologist", isAdmin: false },
  lab: { role: "lab_scientist", isAdmin: false },
  pharmacy: { role: "pharmacist", isAdmin: false },
  doctor: { role: "doctor", isAdmin: false },
  nurse: { role: "nurse", isAdmin: false },
  firstlogin: { role: "doctor", isAdmin: true, firstLogin: true },
};

/** Codes (OTP) the mock always rejects, to try the error path. */
export const WRONG_CODE = "000000";

/** The code that finishes an `old@…` email's unfinished old (v1) sign-up. */
const OLD_SIGNUP_CODE = "123456";

/** As the API does: a wrong, expired or used code is a field error on `code`. */
const invalidCode = () => HttpResponse.json({ code: ["Invalid OTP"] }, { status: 400 });

/**
 * Sign-up scenarios, by the contact's first part, as for login: `exists@…` already has an
 * account (the right code answers 409 `account_exists`), `old@…` too, but from an old (v1)
 * sign-up it never finished (`/verify-account` finishes it with code 123456), and `wait@…` is
 * refused a second code (429 with `Retry-After`) until the page reloads.
 */
const selfSignups = new Set<string>();
const codesSent = new Set<string>();

export function tooSoon(contact: string) {
  if (!contact.toLowerCase().startsWith("wait@")) return null;
  if (!codesSent.has(contact)) {
    codesSent.add(contact);
    return null;
  }
  return HttpResponse.json(
    { detail: "Request was throttled." },
    { status: 429, headers: { "Retry-After": "75" } },
  );
}

/** Where a code went, masked as the API reports it: `a***@example.com`, `+234••••••1234`. */
export function maskContact(contact: string) {
  if (contact.includes("@")) {
    const [name = "", domain] = contact.split("@");
    return `${name.slice(0, 1)}***@${domain}`;
  }
  const digits = contact.replace(/\D/g, "");
  return `+234••••••${digits.slice(-4)}`;
}

const accountExists = () =>
  HttpResponse.json(
    {
      code: "account_exists",
      detail: "An account already uses this contact. Log in or reset your password.",
    },
    { status: 409 },
  );

const identifierRequired = () =>
  HttpResponse.json({ identifier: ["This field is required."] }, { status: 400 });

/**
 * The mock server's "cookie": what the last login returned, so `GET /api/auth/me` can answer
 * after a reload, as the real API does from its session cookie. Kept in sessionStorage: the mock
 * runs in the page, so its memory is gone after a reload. Mock only.
 */
const MOCK_SESSION = "docuhealth-mock-session";

function mockSession(): Record<string, unknown> | null {
  try {
    const saved = sessionStorage.getItem(MOCK_SESSION);
    return saved ? (JSON.parse(saved) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The signed-in staff member's role ("doctor", "nurse"…), or null when none is signed in. */
export function mockStaffRole(): string | null {
  const actingAs = mockSession()?.acting_as;
  const first = Array.isArray(actingAs) ? (actingAs[0] as { role?: unknown } | undefined) : null;
  return typeof first?.role === "string" ? first.role : null;
}

/** The signed-in patient's HIN, or null (staff, nobody, or the dashboard opened without a login). */
export function mockViewerHin(): string | null {
  const session = mockSession();
  const hin = (session?.user as { hin?: unknown } | undefined)?.hin ?? session?.hin;
  return typeof hin === "string" ? hin : null;
}

export function saveMockSession(data: Record<string, unknown> | null) {
  try {
    if (data) sessionStorage.setItem(MOCK_SESSION, JSON.stringify(data));
    else sessionStorage.removeItem(MOCK_SESSION);
  } catch {
    // Storage blocked: `/me` answers 401 and the app asks to log in.
  }
}

/** Marks the mock session's gate step done (NIN verified, first login completed). */
function clearMockNextStep() {
  const session = mockSession();
  if (session) saveMockSession({ ...session, next_step: null });
}

/** Reset passes handed out by the code check, each good for one reset. */
/** The facility application's documents were sent in. */
let documentsSent = false;

const resetPasses = new Set<string>();

/**
 * Sign-up's one contact (16 Dec handoff): exactly one of `email` and `phone`, else a 400 on
 * `email`; a phone ending 9999 is held by another account ("cannot be used", a 400 on `phone`).
 */
export function oneSignupContact(body: { email?: string; phone?: string }): string | Response {
  const { email, phone } = body;
  if (!!email === !!phone) {
    return HttpResponse.json(
      { email: ["Send either an email or a phone number, not both."] },
      { status: 400 },
    );
  }
  if (phone && heldPhone(phone)) return phoneCantBeUsed();
  return (email ?? phone) as string;
}

/** A phone another account holds, in the mock: any ending 9999. */
const heldPhone = (phone: string) => phone.replace(/\D/g, "").endsWith("9999");

const phoneCantBeUsed = () =>
  HttpResponse.json(
    { phone: ["This phone number cannot be used. Try another one."] },
    { status: 400 },
  );

/** Finishing a sign-up needs the address and emergency contact now (16 Dec handoff). */
export function missingHomeContact(body: Record<string, unknown>): Response | null {
  const missing = [
    "street",
    "city",
    "state",
    "country",
    "emergency_contact_name",
    "emergency_contact_phone",
  ].filter((key) => !body[key]);
  return missing.length
    ? HttpResponse.json(
        Object.fromEntries(missing.map((key) => [key, ["This field is required."]])),
        { status: 400 },
      )
    : null;
}

export const authHandlers = [
  http.post(api("/api/auth/login"), async ({ request }) => {
    const body = (await request.json()) as {
      identifier?: string;
      account_type?: "patient" | "staff" | null;
    };
    const scenario = (body.identifier ?? "").split("@")[0]?.toLowerCase() ?? "";
    if (scenario === "wrong") {
      return HttpResponse.json(
        { detail: "Invalid login credentials.", status: "error" },
        { status: 401 },
      );
    }

    // A DocuHealth admin logs in without an account type, as on staging; like the API, they have
    // no name, only the email.
    // Someone on the support desk logs in there too.
    if (!body.account_type && (scenario === "dhadmin" || scenario === "support")) {
      const data = {
        role: scenario,
        next_step: null,
        email: body.identifier ?? "",
        firstname: scenario === "support" ? "Obed" : "",
        lastname: scenario === "support" ? "Adeyinka" : "",
      };
      saveMockSession(data);
      return HttpResponse.json(data);
    }

    const isStaff = body.account_type === "staff";
    const patient = demoLogins[scenario] ?? chinonso;
    const staff = staffScenarios[scenario] ?? { role: "doctor", isAdmin: true };
    const nextStep = isStaff
      ? staff.firstLogin
        ? "admin_details_required"
        : null
      : scenario === "nin"
        ? "nin_not_verified"
        : null;

    const data = {
      email: body.identifier ?? "user@docuhealth.example.com",
      // A hospital admin who hasn't finished first login has no name yet.
      firstname: staff.firstLogin ? "" : isStaff ? "Folake" : patient.firstname,
      lastname: staff.firstLogin ? "" : isStaff ? "Adeyemi" : patient.lastname,
      next_step: nextStep,
      acting_as: isStaff
        ? [
            {
              type: "facility_staff",
              facility_sqid: "hosp_mock_1",
              facility_type: "hospital",
              role: staff.role,
              is_admin: staff.isAdmin,
            },
          ]
        : [{ type: "self" }],
      // A patient's contacts and whether each was proven (16 Dec handoff). `unverified@…` has a
      // phone carried over from old data, never proven: their home shows "Verify your phone".
      ...(!isStaff && {
        phone: "+2348031234567",
        phone_verified: scenario !== "unverified",
        email_verified: true,
      }),
      user: {
        sqid: "usr_mock_1",
        firstname: isStaff ? "Folake" : patient.firstname,
        lastname: isStaff ? "Adeyemi" : patient.lastname,
        email: body.identifier ?? "user@docuhealth.example.com",
        hin: isStaff ? null : patient.hin,
        role: isStaff ? staff.role : "patient",
      },
    };
    saveMockSession(data);
    return HttpResponse.json({ status: "success", message: "Logged in successfully", data });
  }),

  // Who is signed in: the last login's reply, or 401 when there's no session.
  http.get(api("/api/auth/me"), () => {
    const data = mockSession();
    return data
      ? HttpResponse.json({ status: "success", data })
      : HttpResponse.json(
          { detail: "Authentication credentials were not provided." },
          { status: 401 },
        );
  }),

  http.post(api("/api/auth/refresh"), () =>
    HttpResponse.json({
      status: "success",
      data: {},
    }),
  ),

  http.post(api("/api/auth/logout"), () => {
    saveMockSession(null);
    return HttpResponse.json({ status: "success", detail: "Logged out" });
  }),

  http.post(api("/api/auth/nin/verify"), () => {
    clearMockNextStep();
    return HttpResponse.json({ status: "success", message: "NIN verified successfully" });
  }),

  http.post(api("/api/auth/first-login"), () => {
    clearMockNextStep();
    return HttpResponse.json({ status: "success", message: "Admin profile completed" });
  }),

  http.post(api("/api/auth/signup"), async ({ request }) => {
    const body = (await request.json()) as { email?: string; phone?: string };
    const contact = oneSignupContact(body);
    if (contact instanceof Response) return contact;
    const refused = tooSoon(contact);
    if (refused) return refused;
    selfSignups.add(contact);
    return HttpResponse.json({ message: "We sent you a code.", destination: maskContact(contact) });
  }),

  // Desk sign-ups fall through to the receptionist mock, which keeps their details.
  http.post(api("/api/auth/signup/verify-code"), async ({ request }) => {
    const body = (await request.clone().json()) as {
      email?: string;
      phone?: string;
      code?: string;
    };
    const contact = body.phone ?? body.email ?? "";
    // A dependant finishing the login their guardian started (patient-family.ts).
    const upgrading = upgrades.read()[contact];
    if (!selfSignups.has(contact) && !upgrading) return undefined;
    if (body.code === WRONG_CODE) return invalidCode();
    if (/^(exists|old)@/i.test(contact)) return accountExists();
    return HttpResponse.json({
      status: "success",
      data: { signup_token: upgrading ? `upgrade-${upgrading}` : "mock-signup-token" },
    });
  }),

  // Finishing an old (v1) sign-up: the same 200 for any email, as the API does.
  http.post(api("/api/auth/resend-otp"), async ({ request }) => {
    const { email } = (await request.json()) as { email?: string };
    if (!email) return HttpResponse.json({ email: ["This field is required."] }, { status: 400 });
    const refused = tooSoon(email);
    if (refused) return refused;
    return HttpResponse.json({ email });
  }),

  // Only an `old@…` email has an unfinished old sign-up, and only its code 123456 finishes it.
  http.post(api("/api/auth/signup/verify-otp"), async ({ request }) => {
    const { email, otp } = (await request.json()) as { email?: string; otp?: string };
    if (!email?.toLowerCase().startsWith("old@") || otp !== OLD_SIGNUP_CODE) return invalidCode();
    return HttpResponse.json({ email });
  }),

  http.post(api("/api/auth/signup/complete"), async ({ request }) => {
    const missing = missingHomeContact((await request.json()) as Record<string, unknown>);
    if (missing) return missing;
    return HttpResponse.json({
      status: "success",
      message: "Account created",
      data: {
        hin: "1234567890123",
        next_step: null,
        acting_as: [{ type: "self" }],
      },
    });
  }),

  // The same answer whether or not the account exists, as the API does.
  http.post(api("/api/auth/forgot-password"), async ({ request }) => {
    const { identifier } = (await request.json()) as { identifier?: string };
    if (!identifier) return identifierRequired();
    const refused = tooSoon(identifier);
    if (refused) return refused;
    return HttpResponse.json({ message: "If an account exists for this contact, we sent a code." });
  }),

  http.post(api("/api/auth/forgot-password/verify-otp"), async ({ request }) => {
    const { identifier, otp } = (await request.json()) as { identifier?: string; otp?: string };
    if (!identifier) return identifierRequired();
    if (otp === WRONG_CODE) return invalidCode();
    // As the API does: a one-use pass for the reset step, no cookie.
    const resetPass = `reset-${Date.now()}`;
    resetPasses.add(resetPass);
    return HttpResponse.json({ reset_pass: resetPass });
  }),

  http.patch(api("/api/auth/reset-password"), async ({ request }) => {
    const { reset_pass } = (await request.json()) as { reset_pass?: string };
    if (!reset_pass || !resetPasses.delete(reset_pass)) {
      return HttpResponse.json(
        { reset_pass: ["This reset is no longer valid. Ask for a new code."] },
        { status: 400 },
      );
    }
    return HttpResponse.json({ status: "success", message: "Password updated" });
  }),

  http.post(api("/api/auth/facility-applications"), async ({ request }) => {
    const body = (await request.json()) as {
      facility_type?: string;
      name?: string;
      official_email?: string;
    };
    return HttpResponse.json(
      {
        status: "success",
        data: {
          sqid: "fapp_mock_1",
          facility_type: body.facility_type ?? "hospital",
          name: body.name ?? "St. Nicholas Hospital",
          official_email: body.official_email ?? "info@stnicholas.example.com",
          status: "pending",
          created_at: new Date().toISOString(),
        },
      },
      { status: 201 },
    );
  }),

  http.post(api("/api/auth/facility-applications/verify-email"), async ({ request }) => {
    const body = (await request.json()) as { application?: string };
    return HttpResponse.json({
      status: "success",
      data: {
        sqid: body.application ?? "fapp_mock_1",
        facility_type: "hospital",
        name: "St. Nicholas Hospital",
        official_email: "info@stnicholas.example.com",
        // Sent in already (any documents upload since the page loaded): waiting for review.
        status: documentsSent ? "in_review" : "email_verified",
        created_at: new Date().toISOString(),
        parts: [],
      },
    });
  }),

  http.post(api("/api/auth/facility-applications/admin"), async ({ request }) => {
    const body = (await request.json()) as {
      email?: string;
      facility_type?: string;
      profile?: { firstname?: string; lastname?: string; role?: string };
    };
    const isSameEmail = body.email === "info@stnicholas.example.com";
    return HttpResponse.json({
      status: "success",
      data: {
        facility_type: body.facility_type ?? "hospital",
        email: body.email ?? "admin@stnicholas.example.com",
        email_verified: isSameEmail,
        firstname: body.profile?.firstname ?? "Tunde",
        lastname: body.profile?.lastname ?? "Adeyemi",
        role: body.profile?.role ?? "doctor",
      },
    });
  }),

  http.post(api("/api/auth/facility-applications/admin/verify"), async ({ request }) => {
    const body = (await request.json()) as {
      facility_type?: string;
      code?: string;
    };
    if (body.code === WRONG_CODE) return invalidCode();
    return HttpResponse.json({
      status: "success",
      data: {
        facility_type: body.facility_type ?? "hospital",
        email: "admin@stnicholas.example.com",
        email_verified: true,
        firstname: "Tunde",
        lastname: "Adeyemi",
        role: "doctor",
      },
    });
  }),

  http.post(api("/api/auth/facility-applications/documents"), () => {
    documentsSent = true;
    return HttpResponse.json({
      status: "success",
      data: {
        sqid: "fapp_mock_1",
        facility_type: "hospital",
        name: "St. Nicholas Hospital",
        official_email: "info@stnicholas.example.com",
        status: "in_review",
        created_at: new Date().toISOString(),
      },
    });
  }),

  http.post(api("/api/auth/facility-registrations"), async ({ request }) => {
    const body = (await request.json()) as {
      facility_type?: string;
      name?: string;
      official_email?: string;
    };
    return HttpResponse.json(
      {
        status: "success",
        data: {
          sqid: "fac_mock_1",
          facility_type: body.facility_type ?? "hospital",
          name: body.name ?? "Lagoon Hospital",
          official_email: body.official_email ?? "contact@lagoon.example.com",
          code: "DH-FAC-001",
          is_verified: true,
          created_at: new Date().toISOString(),
        },
      },
      { status: 201 },
    );
  }),
];
