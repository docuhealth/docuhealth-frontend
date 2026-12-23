import { HttpResponse, http } from "msw";
import { env } from "@/env";
import { mockStaffRole } from "@/mocks/auth";
import { demoScans } from "@/mocks/demo-scan";
import { readMultipart } from "@/mocks/multipart";
import { actingFor, notLinked, recordEvents } from "@/mocks/patient";
import { accessEntry } from "@/mocks/patient-sharing";

const api = (path: string) => `${env.VITE_API_URL}/api/support/tickets${path}`;

// Patients' reports (PR 299), both sides from one list: the patient's (`/mine`, a dependant's or
// proxy patient's with `X-Acting-For`) and the queue of whoever answers. In the browser the
// address the request comes from says which queue: DocuHealth's own admins get unknown access,
// payments and personal details; a facility's the reports about records. Changes last until the
// page reloads.

const ago = (days: number, hour = 10, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

type Person = { hin: string; firstname: string; lastname: string; gender: string; dob: string };
type Ticket = {
  sqid: string;
  reference: string;
  kind: "incorrect_information" | "unknown_access" | "payment_not_showing";
  status: "sent" | "under_review" | "resolved" | "withdrawn";
  handler: "facility" | "platform";
  problem: string;
  message: string;
  record_label: string;
  about_profile: boolean;
  patient_info: Person;
  filed_by_info: { role: string; firstname: string; lastname: string } | null;
  facility_info: { sqid: string; name: string } | null;
  record_info: { sqid: string; record_type: string; created_at: string } | null;
  access_entry_info: ReturnType<typeof accessEntry> | null;
  attachments: { name: string; size: number; content_type: string; url: string | null }[];
  resolution_note: string;
  created_at: string;
  under_review_at: string | null;
  resolved_at: string | null;
  withdrawn_at: string | null;
};

const chinonso: Person = {
  hin: "1234567890123",
  firstname: "Chinonso",
  lastname: "Okafor",
  gender: "female",
  dob: "1990-04-12",
};
const abc = { sqid: "hosp-abc", name: "ABC Hospital" };
const luth = { sqid: "hosp-luth", name: "LUTH" };

const receiptUrl = demoScans(1, "Receipt")[0]?.url ?? null;

const blank = {
  problem: "",
  message: "",
  record_label: "",
  about_profile: false,
  patient_info: chinonso,
  filed_by_info: { role: "patient", firstname: "Chinonso", lastname: "Okafor" },
  facility_info: null,
  record_info: null,
  access_entry_info: null,
  attachments: [],
  resolution_note: "",
  under_review_at: null,
  resolved_at: null,
  withdrawn_at: null,
};

const tickets: Ticket[] = [
  {
    ...blank,
    sqid: "ticket-lipid",
    reference: "RP-20481736",
    kind: "incorrect_information",
    status: "under_review",
    handler: "facility",
    problem: "wrong_date",
    message: "The test was done on 3 August, not in October. October was my follow-up visit.",
    record_label: "Lipid profile",
    facility_info: abc,
    record_info: { sqid: "lab-lipid", record_type: "lab_test_result", created_at: ago(40) },
    created_at: ago(5, 9, 14),
    under_review_at: ago(4, 11, 2),
  },
  {
    ...blank,
    sqid: "ticket-access",
    reference: "RP-19877204",
    kind: "unknown_access",
    status: "resolved",
    handler: "platform",
    message: "I don’t know this doctor and I haven’t visited that hospital.",
    facility_info: luth,
    created_at: ago(64, 18, 5),
    under_review_at: ago(62, 9, 30),
    resolved_at: ago(59, 10, 12),
    resolution_note:
      "The doctor opened the wrong patient’s record by mistake. LUTH has spoken to them, and they can’t open yours again.",
  },
  {
    ...blank,
    sqid: "ticket-payment",
    reference: "SP-10417552",
    kind: "payment_not_showing",
    status: "sent",
    handler: "platform",
    message: "I paid ₦12,500 for the Family plan by card on Monday, but it still says Free.",
    attachments: [
      { name: "receipt.png", size: 84_000, content_type: "image/png", url: receiptUrl },
    ],
    created_at: ago(2, 14, 14),
  },
  // Someone else's, for the queues.
  {
    ...blank,
    sqid: "ticket-bisi",
    reference: "RP-20498113",
    kind: "incorrect_information",
    status: "sent",
    handler: "facility",
    problem: "not_mine",
    message: "I have never had a chest X-ray at this hospital.",
    record_label: "Chest X-ray, PA view",
    patient_info: {
      hin: "4200000000002",
      firstname: "Bisi",
      lastname: "Adewale",
      gender: "female",
      dob: "1990-03-14",
    },
    filed_by_info: { role: "guardian", firstname: "Tunde", lastname: "Adewale" },
    facility_info: { sqid: "pm9XGQd", name: "Lagos University Teaching Hospital" },
    record_info: { sqid: "scan-bisi", record_type: "scan_result", created_at: ago(9) },
    created_at: ago(3, 16, 40),
  },
];

const isOpen = ({ status }: Ticket) => status === "sent" || status === "under_review";

const paged = (list: Ticket[], request: Request) => {
  const params = new URL(request.url).searchParams;
  const page = Number(params.get("page") ?? 1);
  const size = Number(params.get("size") ?? 10);
  return { count: list.length, results: list.slice((page - 1) * size, page * size) };
};

/** The filters both lists take: `kind`, and `status` (the queue shows open reports without it). */
const filtered = (list: Ticket[], request: Request, all: boolean) => {
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const kind = params.get("kind");
  return list.filter(
    (ticket) =>
      (status ? ticket.status === status : all || isOpen(ticket)) &&
      (!kind || ticket.kind === kind),
  );
};

/** The queue of whoever is asking. */
const queueOf = (request: Request) => {
  const from = request.referrer ? new URL(request.referrer) : null;
  const docuHealth =
    !mockStaffRole() && !!from && /^admin\.|\/admin(?:\/|$)/.test(from.hostname + from.pathname);
  return tickets.filter(({ handler }) => handler === (docuHealth ? "platform" : "facility"));
};

const problems = [
  { code: "not_mine", label: "It’s not mine", about: ["record"] },
  { code: "wrong_value", label: "Wrong result or value", about: ["record", "profile"] },
  { code: "wrong_date", label: "Wrong date", about: ["record", "profile"] },
  { code: "wrong_provider", label: "Wrong doctor or facility", about: ["record"] },
  { code: "other", label: "Something else", about: ["record", "profile"] },
];

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });
const refused = (detail: string) => HttpResponse.json({ detail }, { status: 400 });

let nextNumber = 20_500_118;

export const supportTicketHandlers = [
  // Before `/mine/:sqid`, which would otherwise take "options" for a sqid.
  http.get(api("/mine/options"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    return HttpResponse.json({
      kinds: [
        {
          code: "incorrect_information",
          label: "Wrong information in the record",
          about: ["record", "profile"],
        },
        { code: "unknown_access", label: "Unexpected access", about: ["access_entry"] },
        // Payments are the account's: never on someone else's behalf.
        ...(who.own
          ? [{ code: "payment_not_showing", label: "Payment not showing", about: [] }]
          : []),
      ],
      problems,
    });
  }),
  http.get(api("/mine"), ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const mine = tickets
      .filter(({ patient_info }) => patient_info.hin === who.hin)
      .toSorted((a, b) => b.created_at.localeCompare(a.created_at));
    return HttpResponse.json(paged(filtered(mine, request, true), request));
  }),
  http.get(api("/mine/:sqid"), ({ params, request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const ticket = tickets.find(
      ({ sqid, patient_info }) => sqid === params.sqid && patient_info.hin === who.hin,
    );
    return ticket ? HttpResponse.json(ticket) : notFound();
  }),
  http.post(api("/mine"), async ({ request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const isForm = request.headers.get("content-type")?.includes("multipart");
    const form = isForm ? await readMultipart(request) : null;
    const body = (
      form ? { kind: form.get("kind"), message: form.get("message") } : await request.json()
    ) as {
      kind: Ticket["kind"];
      record?: string;
      about_profile?: boolean;
      problem?: string;
      record_label?: string;
      access_entry?: string;
      message?: string;
    };
    const message = body.message?.trim() ?? "";
    if ((body.kind === "payment_not_showing" || body.problem === "other") && !message) {
      return HttpResponse.json({ message: ["This field is required."] }, { status: 400 });
    }
    const event = body.record ? recordEvents.find(({ sqid }) => sqid === body.record) : undefined;
    if (body.record && !event) {
      return HttpResponse.json({ record: ["Not found."] }, { status: 400 });
    }
    const access = body.access_entry ? accessEntry(body.access_entry) : null;
    const same = tickets.find(
      (ticket) =>
        isOpen(ticket) &&
        ticket.patient_info.hin === who.hin &&
        ticket.kind === body.kind &&
        (event
          ? ticket.record_info?.sqid === event.sqid
          : access
            ? ticket.access_entry_info?.sqid === access.sqid
            : body.about_profile && ticket.about_profile),
    );
    if (same) {
      return HttpResponse.json(
        {
          detail: "You already have an open report about this.",
          sqid: same.sqid,
          reference: same.reference,
        },
        { status: 400 },
      );
    }
    const number = nextNumber++;
    const ticket: Ticket = {
      ...blank,
      sqid: `ticket-${number}`,
      reference: `${body.kind === "payment_not_showing" ? "SP" : "RP"}-${number}`,
      kind: body.kind,
      status: "sent",
      handler: event ? "facility" : "platform",
      problem: body.problem ?? "",
      message,
      record_label: body.record_label ?? "",
      about_profile: !!body.about_profile,
      patient_info: who.own ? chinonso : { ...chinonso, hin: who.hin, firstname: "", lastname: "" },
      filed_by_info: {
        role: who.own ? "patient" : "guardian",
        firstname: "Chinonso",
        lastname: "Okafor",
      },
      facility_info: event?.hospital_info ?? access?.facility_info ?? null,
      record_info: event
        ? { sqid: event.sqid, record_type: event.record_type, created_at: event.created_at }
        : null,
      access_entry_info: access,
      attachments: (form?.fileNames("attachments") ?? []).map((name) => ({
        name,
        size: 1000,
        content_type: /\.pdf$/i.test(name) ? "application/pdf" : "image/png",
        url: receiptUrl,
      })),
      created_at: new Date().toISOString(),
    };
    tickets.push(ticket);
    return HttpResponse.json(ticket, { status: 201 });
  }),
  http.post(api("/mine/:sqid/withdraw"), ({ params, request }) => {
    const who = actingFor(request);
    if (!who) return notLinked();
    const ticket = tickets.find(
      ({ sqid, patient_info }) => sqid === params.sqid && patient_info.hin === who.hin,
    );
    if (!ticket) return notFound();
    if (!isOpen(ticket)) return refused("Only an open report can be withdrawn.");
    ticket.status = "withdrawn";
    ticket.withdrawn_at = new Date().toISOString();
    return HttpResponse.json(ticket);
  }),

  http.get(api(""), ({ request }) => {
    const queue = filtered(queueOf(request), request, false).toSorted((a, b) =>
      a.created_at.localeCompare(b.created_at),
    );
    return HttpResponse.json(paged(queue, request));
  }),
  http.get(api("/:sqid"), ({ params }) => {
    const ticket = tickets.find(({ sqid }) => sqid === params.sqid);
    return ticket ? HttpResponse.json(ticket) : notFound();
  }),
  http.post(api("/:sqid/start-review"), ({ params }) => {
    const ticket = tickets.find(({ sqid }) => sqid === params.sqid);
    if (!ticket) return notFound();
    if (ticket.status !== "sent") return refused("Only a new report can be taken into review.");
    ticket.status = "under_review";
    ticket.under_review_at = new Date().toISOString();
    return HttpResponse.json(ticket);
  }),
  http.post(api("/:sqid/resolve"), async ({ params, request }) => {
    const ticket = tickets.find(({ sqid }) => sqid === params.sqid);
    if (!ticket) return notFound();
    const { resolution_note } = (await request.json()) as { resolution_note?: string };
    if (!resolution_note?.trim()) {
      return HttpResponse.json({ resolution_note: ["This field is required."] }, { status: 400 });
    }
    if (!isOpen(ticket)) return refused("This report is already closed.");
    ticket.status = "resolved";
    ticket.resolved_at = new Date().toISOString();
    ticket.resolution_note = resolution_note.trim();
    return HttpResponse.json(ticket);
  }),
];
