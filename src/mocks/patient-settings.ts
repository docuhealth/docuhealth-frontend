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

const done = () => HttpResponse.json({ detail: "Done." });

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

let notifications = {
  channels: { push: true, sms: true, email: false },
  topics: {
    appointmentReminders: true,
    appointmentRescheduled: true,
    appointmentCancelled: false,
    newBills: true,
    refundUpdates: false,
    paymentReminders: false,
    newRecords: true,
    labResults: false,
    recordUpdates: false,
    recordShared: false,
  },
};

let profile = {
  ninLastFour: "4821",
  ninVerified: true,
  dob: "1990-05-14",
  gender: "male",
  street: "12 Admiralty Way",
  city: "Lekki",
  state: "Lagos",
  photoUrl: null as string | null,
};

export const patientSettingsHandlers = [
  http.get(pending("/profile"), () => HttpResponse.json(profile)),
  http.post(pending("/profile/photo"), () => done()),
  http.post(pending("/profile/photo/remove"), () => {
    profile = { ...profile, photoUrl: null };
    return done();
  }),
  // Real endpoints with no mock elsewhere.
  http.patch(`${env.VITE_API_URL}/api/patients/update`, async ({ request }) => {
    const body = (await request.json()) as { profile?: Partial<typeof profile> };
    profile = { ...profile, ...body.profile };
    return HttpResponse.json({
      profile: { ...body.profile, dob: profile.dob },
      updated_at: new Date().toISOString(),
    });
  }),
  http.delete(
    `${env.VITE_API_URL}/api/patients/delete`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get(pending("/devices"), () => HttpResponse.json(devices)),
  http.get(pending("/activity"), () => HttpResponse.json(activity)),
  http.get(pending("/security"), () => HttpResponse.json(security)),
  http.get(pending("/notifications"), () => HttpResponse.json(notifications)),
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
  http.post(pending("/notifications"), async ({ request }) => {
    notifications = (await request.json()) as typeof notifications;
    return HttpResponse.json(notifications);
  }),
  http.patch(`${env.VITE_API_URL}/api/patients/profile`, async ({ request }) => {
    const body = (await request.json()) as Record<string, string>;
    return HttpResponse.json({
      firstname: body.firstname ?? "Chinonso",
      lastname: body.lastname ?? "Okafor",
      phone_num: body.phone_num ?? "",
    });
  }),
];
