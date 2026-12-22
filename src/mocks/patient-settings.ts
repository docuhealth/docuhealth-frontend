import { HttpResponse, http } from "msw";
import { env } from "@/env";

const pending = (path: string) => `${env.VITE_API_URL}/api/pending/patient/settings${path}`;

// TODO(api): demo data and actions for the patient's Settings screens
// (src/features/patient/api/pending-settings.ts). Only the mock dev server asks for these.
// Three devices (this iPhone 17, an iPad that signed in this morning, and a Samsung), the iPad's
// new sign-in and a share in the recent activity. Signing out, confirming a sign-in and the
// switches change this in memory until the page reloads.
// Also `PATCH /api/patients/profile`, which is real but has no mock elsewhere.

const today = (hour: number, minute: number) => {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

type Device = {
  id: string;
  name: string;
  kind: "phone" | "tablet" | "computer";
  system: string | null;
  location: string | null;
  lastActiveAt: string;
  current: boolean;
};

let devices: Device[] = [
  {
    id: "dev-iphone",
    name: "iPhone 17",
    kind: "phone",
    system: "iOS 26.1",
    location: "Lagos",
    lastActiveAt: new Date().toISOString(),
    current: true,
  },
  {
    id: "dev-ipad",
    name: "iPad",
    kind: "tablet",
    system: "iPadOS 26.1",
    location: "Lagos",
    lastActiveAt: "2026-09-28T07:41:00",
    current: false,
  },
  {
    id: "dev-samsung",
    name: "Samsung Galaxy A54",
    kind: "phone",
    system: "Android 15",
    location: "Abuja",
    lastActiveAt: "2026-08-02T18:20:00",
    current: false,
  },
];

type Activity = {
  id: string;
  kind: "sign_in" | "record_shared";
  at: string;
  isNew: boolean;
  by: string | null;
  signIn: {
    deviceId: string | null;
    device: string;
    system: string | null;
    location: string | null;
    method: string | null;
    appVersion: string | null;
  } | null;
};

const activity: Activity[] = [
  {
    id: "act-ipad",
    kind: "sign_in",
    at: today(7, 41),
    isNew: true,
    by: null,
    signIn: {
      deviceId: "dev-ipad",
      device: "iPad",
      system: "iPadOS 26.1",
      location: "Lagos, Nigeria",
      method: "HIN + password",
      appVersion: "2.4.0",
    },
  },
  {
    id: "act-share",
    kind: "record_shared",
    at: "2026-09-28T10:00:00",
    isNew: false,
    by: "Dr. John Doe",
    signIn: null,
  },
];

let security = { biometrics: true, passkey: true, autoLock: "5m" };

let profile = {
  ninLastFour: "4821",
  ninVerified: true,
  dob: "1990-05-14",
  gender: "male",
  street: "12 Admiralty Way",
  city: "Lekki",
  state: "Lagos",
  photoUrl: null as string | null,
  emergencyName: "Ngozi Okafor" as string | null,
  emergencyPhone: "+2348029876543" as string | null,
};

const DEMO_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#0f766e"/><text x="48" y="60" font-family="sans-serif" font-size="36" fill="#fff" text-anchor="middle">CO</text></svg>',
)}`;

/** Names, date of birth and sex can't change once the NIN is verified (16 Dec handoff). */
const LOCKED = "Locked once the NIN is verified. Ask the front desk to correct it.";

export const patientSettingsHandlers = [
  http.get(pending("/profile"), () => HttpResponse.json(profile)),
  // The dashboard's `patient_info`, which is where the Account tab reads the photo and emergency
  // contact (the rest of the dashboard isn't used).
  http.get(`${env.VITE_API_URL}/api/patients/dashboard`, () =>
    HttpResponse.json({
      medical_records: { count: 0, next: null, previous: null, results: [] },
      patient_info: {
        firstname: "Chinonso",
        lastname: "Okafor",
        dob: profile.dob,
        profile_image: profile.photoUrl,
        emergency_contact_name: profile.emergencyName ?? "",
        emergency_contact_phone: profile.emergencyPhone ?? "",
      },
    }),
  ),
  // A file named "fake.png" stands for one whose contents aren't a picture.
  http.put(`${env.VITE_API_URL}/api/patients/profile/picture`, async ({ request }) => {
    // Read as text: the test client's multipart doesn't parse with formData().
    const body = await request.text();
    const name = /name="profile_image"; filename="([^"]+)"/.exec(body)?.[1];
    if (!name || name === "fake.png") {
      return HttpResponse.json(
        { profile_image: ["Upload a JPEG, PNG, WebP or HEIC image."] },
        { status: 400 },
      );
    }
    // A stand-in picture (the demo patient's initials) as its public URL.
    profile = { ...profile, photoUrl: DEMO_PHOTO };
    return HttpResponse.json({ profile_image: profile.photoUrl });
  }),
  http.delete(`${env.VITE_API_URL}/api/patients/profile/picture`, () => {
    profile = { ...profile, photoUrl: null };
    return HttpResponse.json({ profile_image: null });
  }),
  // Real endpoints with no mock elsewhere.
  http.delete(`${env.VITE_API_URL}/api/patients/delete`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { password?: string } | null;
    if (!body?.password) {
      return HttpResponse.json({ password: ["This field is required."] }, { status: 400 });
    }
    if (body.password === "wrong") {
      return HttpResponse.json({ password: ["Password is incorrect."] }, { status: 400 });
    }
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(pending("/devices"), () => HttpResponse.json(devices)),
  http.get(pending("/activity"), () => HttpResponse.json(activity)),
  http.get(pending("/security"), () => HttpResponse.json(security)),
  http.post(pending("/devices/sign-out-others"), () => {
    devices = devices.filter((device) => device.current);
    return HttpResponse.json({ detail: "Signed out." });
  }),
  http.post(pending("/devices/:id/sign-out"), ({ params }) => {
    devices = devices.filter((device) => device.id !== params.id || device.current);
    for (const item of activity) {
      if (item.signIn && item.signIn.deviceId === params.id) item.signIn.deviceId = null;
    }
    return HttpResponse.json({ detail: "Signed out." });
  }),
  http.post(pending("/activity/:id/confirm"), ({ params }) => {
    const item = activity.find((entry) => entry.id === params.id);
    if (item) item.isNew = false;
    return HttpResponse.json({ detail: "Confirmed." });
  }),
  http.post(pending("/security"), async ({ request }) => {
    security = (await request.json()) as typeof security;
    return HttpResponse.json(security);
  }),
  // `UpdatePatientBasicInfo`: the details, flat (the old `/api/patients/update` is gone).
  http.patch(`${env.VITE_API_URL}/api/patients/profile`, async ({ request }) => {
    const body = (await request.json()) as Record<string, string | undefined>;
    if (profile.ninVerified && body.gender && body.gender !== profile.gender) {
      return HttpResponse.json({ gender: [LOCKED] }, { status: 400 });
    }
    const { emergency_contact_name: emergencyName, emergency_contact_phone: phone } = body;
    profile = {
      ...profile,
      ...(body.gender && { gender: body.gender }),
      ...(body.street && { street: body.street }),
      ...(body.city && { city: body.city }),
      ...(body.state && { state: body.state }),
      ...(emergencyName && { emergencyName }),
      // Saved in +234 form, as the API does.
      ...(phone && { emergencyPhone: phone.replace(/^0/, "+234").replace(/[\s\-()]/g, "") }),
    };
    return HttpResponse.json({
      firstname: body.firstname ?? "Chinonso",
      lastname: body.lastname ?? "Okafor",
      middlename: null,
      dob: profile.dob,
      gender: profile.gender,
      street: profile.street,
      city: profile.city,
      state: profile.state,
      country: "Nigeria",
      emergency_contact_name: profile.emergencyName ?? "",
      emergency_contact_phone: profile.emergencyPhone ?? "",
    });
  }),
];
