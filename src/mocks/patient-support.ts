import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}/api/pending/patient/support${path}`;

// TODO(api): demo messages to support and app problems (src/features/patient/api/pending-support.ts).
// Only the mock dev server asks for these. A question about adding a parent (support is looking
// into it) and the app freezing on Bills & payments (resolved). Sending, and adding more
// information, change this in memory until the page reloads; a new one is passed on at once. The
// reports the API takes are in src/mocks/support-tickets.ts.

const daysAgo = (days: number, hour = 10, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

type Report = {
  id: string;
  reference: string;
  kind: "message" | "problem";
  title: string;
  sentAt: string;
  topic: string | null;
  message: string;
  attachments: string[];
  device: string | null;
  notes: { at: string; message: string }[];
  forwardedAt: string | null;
  reviewedAt: string | null;
  resolvedAt: string | null;
};

const none = {
  topic: null,
  device: null,
  notes: [],
};

const reports: Report[] = [
  {
    ...none,
    id: "sp-10417",
    reference: "SP-10417",
    kind: "message",
    title: "Question about Family & proxy",
    sentAt: daysAgo(2, 14, 14),
    topic: "Family & proxy",
    message: "How do I add my mother, who doesn’t have a phone?",
    attachments: [],
    forwardedAt: daysAgo(2, 14, 20),
    reviewedAt: null,
    resolvedAt: null,
  },
  {
    ...none,
    id: "rp-20317",
    reference: "RP-20317",
    kind: "problem",
    title: "App froze on Bills & payments",
    sentAt: daysAgo(44, 16, 40),
    topic: "Bills & payments",
    message: "The page froze when I tapped Pay and I had to close the app.",
    attachments: ["screenshot.png"],
    device: "Chrome · Android 15",
    forwardedAt: daysAgo(44, 16, 45),
    reviewedAt: daysAgo(44, 18, 2),
    resolvedAt: daysAgo(42, 9, 30),
  },
];

let nextNumber = 10418;

export const patientSupportHandlers = [
  http.get(api("/reports"), () => HttpResponse.json({ reports })),

  http.post(api("/reports"), async ({ request }) => {
    const body = (await request.json()) as Omit<
      Report,
      "id" | "reference" | "sentAt" | "forwardedAt" | "reviewedAt" | "resolvedAt" | "notes"
    >;
    const number = nextNumber++;
    const prefix = body.kind === "message" ? "SP" : "RP";
    const now = new Date().toISOString();
    const report: Report = {
      ...body,
      id: `${prefix.toLowerCase()}-${number}`,
      reference: `${prefix}-${number}`,
      sentAt: now,
      forwardedAt: now,
      reviewedAt: null,
      resolvedAt: null,
      notes: [],
    };
    reports.unshift(report);
    return HttpResponse.json(report, { status: 201 });
  }),

  http.post(api("/reports/:id/notes"), async ({ params, request }) => {
    const report = reports.find((each) => each.id === params.id);
    if (!report) return HttpResponse.json({ detail: "Report not found" }, { status: 404 });
    const { message } = (await request.json()) as { message: string };
    report.notes.push({ at: new Date().toISOString(), message });
    return HttpResponse.json(report);
  }),
];
