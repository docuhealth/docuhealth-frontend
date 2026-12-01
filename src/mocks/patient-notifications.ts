import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}/api/pending/patient/notifications${path}`;

// TODO(api): demo notifications for the top bar (src/features/patient/api/pending-notifications.ts).
// Only the mock dev server asks for these. Three from today (two unread), two from yesterday.
// Marking read changes them in memory until the page reloads.

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const yesterday = (hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const notifications = [
  {
    id: "n-lab",
    category: "clinical",
    kind: "lab_result",
    title: "New lab result",
    text: "Full Blood Count from ABC Hospital is ready.",
    at: ago(15),
    read: false,
  },
  {
    id: "n-sign-in",
    category: "security",
    kind: "sign_in",
    title: "New sign-in on iPad",
    text: "Lagos, Nigeria · Not you? Secure your account.",
    at: ago(60),
    read: false,
  },
  {
    id: "n-appointment",
    category: "appointments",
    kind: "appointment",
    title: "Appointment reminder",
    text: "Dr. Okafor, today at 10:00 AM",
    at: ago(120),
    read: true,
  },
  {
    id: "n-bill",
    category: "financial",
    kind: "bill",
    title: "New bill",
    text: "₦25,000 from ABC Hospital · due 25 Oct",
    at: yesterday(16),
    read: true,
  },
  {
    id: "n-shared",
    category: "clinical",
    kind: "record_shared",
    title: "Record shared",
    text: "Dr. John Doe viewed your shared record.",
    at: yesterday(11),
    read: true,
  },
];

export const patientNotificationHandlers = [
  http.get(api(""), () => HttpResponse.json(notifications)),
  http.post(api("/read-all"), () => {
    for (const item of notifications) item.read = true;
    return HttpResponse.json({ detail: "Read." });
  }),
  http.post(api("/:id/read"), ({ params }) => {
    const item = notifications.find((entry) => entry.id === params.id);
    if (item) item.read = true;
    return HttpResponse.json({ detail: "Read." });
  }),
];
