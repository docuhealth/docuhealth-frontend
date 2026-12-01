import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}/api/pending/patient/sharing${path}`;

// TODO(api): demo data and actions for the patient's Sharing & privacy screens
// (src/features/patient/api/pending-sharing.ts). Only the mock dev server asks for these.
// As in the designs: one running share (Dr. John Doe at Garki Hospital), one that expired
// (Dr. Bisi Adeyemi at LUTH), a dispensing share with Reddington Lab and one the patient stopped
// (Dr. Emeka Obi); a few views; three facilities that treated the patient (LUTH switched off);
// St. Nicholas Hospital's access revoked; and the people at each demo facility. The one-time code
// is always 123456. Sharing, changing and stopping shares and the facility switches change this
// in memory until the page reloads.

const CODE = "123456";

const daysFrom = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};
const at = (days: number, hour: number, minute = 0) => {
  const date = new Date(daysFrom(days, hour));
  date.setMinutes(minute);
  return date.toISOString();
};

type Share = {
  id: string;
  recipient: { id: string | null; name: string; role: string | null; photoUrl: string | null };
  facility: { name: string; area: string | null };
  items: string[];
  access: "view" | "download" | "dispensing";
  createdAt: string;
  expiresAt: string;
  stoppedAt: string | null;
  sharedBy: string | null;
  lastViewedAt: string | null;
};

const people = [
  {
    id: "doc-okafor",
    name: "Dr. Adaeze Okafor",
    role: "Consultant Physician",
    facility: "ABC Hospital",
    facilityArea: "Ikeja",
  },
  {
    id: "doc-adeyemi",
    name: "Dr. Isaac Adeyemi",
    role: "General Practitioner",
    facility: "ABC Hospital",
    facilityArea: "Ikeja",
  },
  {
    id: "doc-doe",
    name: "Dr. John Doe",
    role: "Cardiologist",
    facility: "Garki Hospital",
    facilityArea: "Abuja",
  },
  {
    id: "doc-bisi",
    name: "Dr. Bisi Adeyemi",
    role: "Consultant Physician",
    facility: "LUTH",
    facilityArea: "Idi-Araba",
  },
  {
    id: "doc-obi",
    name: "Dr. Emeka Obi",
    role: "General Practitioner",
    facility: "ABC Hospital",
    facilityArea: "Ikeja",
  },
  {
    id: "doc-bello",
    name: "Dr. Kemi Bello",
    role: "Endocrinologist",
    facility: "Reddington Hospital",
    facilityArea: null,
  },
  {
    id: "doc-eze",
    name: "Dr. Chidi Eze",
    role: "Ophthalmologist",
    facility: "Reddington Hospital",
    facilityArea: null,
  },
  {
    id: "doc-balogun",
    name: "Dr. Tunde Balogun",
    role: "Consultant Surgeon",
    facility: "LUTH",
    facilityArea: "Idi-Araba",
  },
  {
    id: "lab-nwosu",
    name: "Ngozi Nwosu",
    role: "Lab Scientist",
    facility: "Reddington Lab",
    facilityArea: null,
  },
];

const shares: Share[] = [
  {
    id: "share-1",
    recipient: { id: "doc-doe", name: "Dr. John Doe", role: "Cardiologist", photoUrl: null },
    facility: { name: "Garki Hospital", area: "Abuja" },
    items: ["lab_results", "medications", "allergies", "visit_summaries"],
    access: "view",
    createdAt: at(-3, 18, 12),
    expiresAt: daysFrom(20),
    stoppedAt: null,
    sharedBy: null,
    lastViewedAt: at(-2, 8, 40),
  },
  {
    id: "share-2",
    recipient: {
      id: "doc-bisi",
      name: "Dr. Bisi Adeyemi",
      role: "Consultant Physician",
      photoUrl: null,
    },
    facility: { name: "LUTH", area: "Idi-Araba" },
    items: ["lab_results", "medications"],
    access: "view",
    createdAt: at(-183, 10, 20),
    expiresAt: daysFrom(-154),
    stoppedAt: null,
    sharedBy: null,
    lastViewedAt: at(-170, 15, 5),
  },
  {
    id: "share-3",
    recipient: { id: null, name: "Reddington Lab", role: null, photoUrl: null },
    facility: { name: "Victoria Island", area: "Lagos" },
    items: ["lab_results"],
    access: "dispensing",
    createdAt: at(-210, 9, 30),
    expiresAt: daysFrom(-203),
    stoppedAt: null,
    sharedBy: null,
    lastViewedAt: at(-205, 11, 0),
  },
  {
    id: "share-4",
    recipient: {
      id: "doc-obi",
      name: "Dr. Emeka Obi",
      role: "General Practitioner",
      photoUrl: null,
    },
    facility: { name: "ABC Hospital", area: "Ikeja" },
    items: ["health_summary", "medications"],
    access: "view",
    createdAt: at(-280, 14, 0),
    expiresAt: daysFrom(-190),
    stoppedAt: at(-274, 16, 45),
    sharedBy: null,
    lastViewedAt: null,
  },
];

const history = [
  {
    id: "view-1",
    viewer: { name: "Dr. John Doe", role: "Cardiologist" },
    facility: "Garki Hospital",
    place: "Garki Hospital, Abuja",
    action: "viewed",
    byPatient: false,
    at: at(-2, 8, 40),
  },
  {
    id: "view-2",
    viewer: { name: "Dr. Adaeze Okafor", role: "Consultant Physician" },
    facility: "ABC Hospital",
    place: "ABC Hospital, Ikeja",
    action: "viewed",
    byPatient: false,
    at: at(-6, 10, 5),
  },
  {
    id: "view-3",
    viewer: { name: "Pharmacist on duty", role: "Pharmacist" },
    facility: "ABC Hospital",
    place: "Pharmacy · ABC Hospital",
    action: "dispensing",
    byPatient: false,
    at: at(-6, 11, 40),
  },
  {
    id: "view-4",
    viewer: { name: "Chinonso Okafor", role: null },
    facility: "Garki Hospital",
    place: "Shared with Dr. John Doe",
    action: "shared",
    byPatient: true,
    at: at(-3, 18, 12),
  },
  {
    id: "view-5",
    viewer: { name: "Dr. Bisi Adeyemi", role: "Consultant Physician" },
    facility: "LUTH",
    place: "LUTH, Idi-Araba",
    action: "viewed",
    byPatient: false,
    at: at(-170, 15, 5),
  },
];

const partCounts = [
  { part: "lab_results", count: 12 },
  { part: "medications", count: 3 },
  { part: "allergies", count: 1 },
  { part: "radiology", count: 2 },
  { part: "visit_summaries", count: 4 },
  { part: "immunizations", count: 6 },
  { part: "documents", count: 2 },
];

const facilities = [
  {
    id: "abc",
    name: "ABC Hospital",
    area: "Ikeja",
    photoUrl: null,
    treatingSince: "2019-03-12",
    lastVisitAt: daysFrom(-12),
    hasAccess: true,
  },
  {
    id: "reddington",
    name: "Reddington Hospital",
    area: null,
    photoUrl: null,
    treatingSince: "2026-01-20",
    lastVisitAt: daysFrom(-30),
    hasAccess: true,
  },
  {
    id: "luth",
    name: "LUTH",
    area: "Idi-Araba",
    photoUrl: null,
    treatingSince: null,
    lastVisitAt: daysFrom(-170),
    hasAccess: false,
  },
];

const revoked = [
  { id: "st-nicholas", name: "St. Nicholas Hospital", photoUrl: null, revokedAt: daysFrom(-109) },
];

const durationDays: Record<string, number> = { "24h": 1, "7d": 7, "30d": 30, "90d": 90 };

type Request = {
  facility: string;
  personId: string;
  items: string[];
  duration: string;
};
const requests = new Map<string, Request>();

const sent = (requestId: string) =>
  HttpResponse.json({ requestId, sentTo: "+234 ••• ••• 4821" }, { status: 201 });

const accessCode = () => {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join(
    "",
  );
};

export const patientSharingHandlers = [
  http.get(api("/shares"), () => HttpResponse.json(shares)),
  http.get(api("/history"), () => HttpResponse.json(history)),
  http.get(api("/facilities"), () => HttpResponse.json(facilities)),
  http.get(api("/parts"), () => HttpResponse.json(partCounts)),
  http.get(api("/revoked"), () => HttpResponse.json(revoked)),
  http.get(api("/shares/:id"), ({ params }) =>
    HttpResponse.json(shares.find((each) => each.id === params.id) ?? null),
  ),
  http.get(api("/people"), () => HttpResponse.json(people)),

  http.post(api("/shares"), async ({ request }) => {
    const body = (await request.json()) as Request;
    const id = `req-${Date.now()}`;
    requests.set(id, body);
    return sent(id);
  }),

  http.post(api("/requests/:id/resend"), ({ params }) => sent(String(params.id))),

  http.post(api("/requests/:id/verify"), async ({ params, request }) => {
    const { code } = (await request.json()) as { code: string };
    if (code !== CODE) {
      return HttpResponse.json(
        { code: "wrong_code", message: "That code isn’t right. Check the SMS and try again." },
        { status: 400 },
      );
    }
    const asked = requests.get(String(params.id));
    if (!asked) {
      return HttpResponse.json(
        { code: "expired", message: "That request has expired. Start again." },
        { status: 404 },
      );
    }
    requests.delete(String(params.id));
    const person = people.find((each) => each.id === asked.personId) ?? people[0]!;
    const expiresAt = new Date(Date.now() + (durationDays[asked.duration] ?? 7) * 86_400_000);
    const share: Share = {
      id: `share-${Date.now()}`,
      recipient: { id: person.id, name: person.name, role: person.role, photoUrl: null },
      facility: { name: person.facility, area: person.facilityArea },
      items: asked.items,
      access: "view",
      createdAt: new Date().toISOString(),
      expiresAt: expiresAt.toISOString(),
      stoppedAt: null,
      sharedBy: null,
      lastViewedAt: null,
    };
    shares.unshift(share);
    const issued = accessCode();
    return HttpResponse.json(
      { share, accessCode: issued, link: `https://docuhealth.app/shared/${issued}` },
      { status: 201 },
    );
  }),

  http.post(api("/shares/:id/stop"), ({ params }) => {
    const share = shares.find((each) => each.id === params.id);
    if (!share) return HttpResponse.json({ message: "That share has ended." }, { status: 404 });
    share.stoppedAt = new Date().toISOString();
    return HttpResponse.json(share);
  }),

  http.post(api("/shares/:id/update"), async ({ params, request }) => {
    const share = shares.find((each) => each.id === params.id);
    if (!share) return HttpResponse.json({ message: "That share has ended." }, { status: 404 });
    const change = (await request.json()) as {
      items: string[];
      access: "view" | "download";
      duration: string;
    };
    share.items = change.items;
    share.access = change.access;
    // "No end" lasts ten years here.
    const days = { "30d": 30, "60d": 60, "90d": 90, "1y": 365, none: 3650 }[change.duration] ?? 30;
    share.expiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
    return HttpResponse.json(share);
  }),

  http.post(api("/facilities/:id"), async ({ params, request }) => {
    const facility = facilities.find((each) => each.id === params.id);
    if (!facility) return HttpResponse.json({ message: "Facility not found." }, { status: 404 });
    const { hasAccess } = (await request.json()) as { hasAccess: boolean };
    facility.hasAccess = hasAccess;
    const index = revoked.findIndex((each) => each.id === facility.id);
    if (index >= 0) revoked.splice(index, 1);
    if (!hasAccess) {
      const name = [facility.name, facility.area].filter(Boolean).join(", ");
      revoked.unshift({
        id: facility.id,
        name,
        photoUrl: null,
        revokedAt: new Date().toISOString(),
      });
    }
    return HttpResponse.json(facility);
  }),
];
