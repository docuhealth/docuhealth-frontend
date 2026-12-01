import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}/api/pending/patient/support${path}`;

// TODO(api): demo help & support reports for the patient
// (src/features/patient/api/pending-support.ts). Only the mock dev server asks for these. A wrong
// date on a lipid profile (ABC Hospital is checking it), the app freezing on Bills & payments
// (resolved), access by a doctor at LUTH the patient didn't recognise (resolved by the Privacy
// team), and a payment that isn't showing (support is looking into it). Sending, and adding more
// information, change this in memory until the page reloads; a new report is passed on at once.

const daysAgo = (days: number, hour = 10, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

type Report = {
  id: string;
  reference: string;
  kind: "message" | "problem" | "incorrect" | "access";
  title: string;
  sentAt: string;
  topic: string | null;
  record: string | null;
  facility: string | null;
  problem: string | null;
  who: string | null;
  when: string | null;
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
  record: null,
  facility: null,
  problem: null,
  who: null,
  when: null,
  device: null,
  notes: [],
};

const reports: Report[] = [
  {
    ...none,
    id: "sp-10417",
    reference: "SP-10417",
    kind: "message",
    title: "Payment not showing",
    sentAt: daysAgo(2, 14, 14),
    topic: "Bills & payments",
    message: "I paid my ABC Hospital bill by transfer on Monday but it still shows as outstanding.",
    attachments: ["receipt.pdf"],
    forwardedAt: daysAgo(2, 14, 20),
    reviewedAt: null,
    resolvedAt: null,
  },
  {
    ...none,
    id: "rp-20481",
    reference: "RP-20481",
    kind: "incorrect",
    title: "Wrong date on Lipid profile",
    sentAt: daysAgo(30, 9, 14),
    record: "Lipid profile · 12 Oct",
    facility: "ABC Hospital",
    problem: "Wrong date",
    message: "The test was done on 3 Aug, not 12 Oct. 12 Oct was my follow-up visit.",
    attachments: [],
    forwardedAt: daysAgo(30, 9, 20),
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
  {
    ...none,
    id: "rp-19877",
    reference: "RP-19877",
    kind: "access",
    title: "Unknown access by Dr. John Doe",
    sentAt: daysAgo(64, 18, 5),
    facility: "LUTH",
    who: "Dr. John Doe",
    when: daysAgo(64, 14, 17),
    message: "I don’t know Dr. John Doe and I haven’t visited that hospital.",
    attachments: [],
    forwardedAt: daysAgo(64, 18, 10),
    reviewedAt: daysAgo(60, 12, 0),
    resolvedAt: daysAgo(59, 10, 12),
  },
];

let nextNumber = 10418;

export const patientSupportHandlers = [
  http.get(api("/reports"), () => HttpResponse.json({ reports })),

  http.post(api("/reports"), async ({ request }) => {
    const { accessId: _accessId, ...body } = (await request.json()) as Omit<
      Report,
      "id" | "reference" | "sentAt" | "forwardedAt" | "reviewedAt" | "resolvedAt" | "notes"
    > & { accessId: string | null };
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
