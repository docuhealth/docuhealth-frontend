import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}/api/pending/facility/support/tickets${path}`;

// TODO(api): demo support tickets between the hospital and the DocuHealth team
// (src/features/hospital-admin/api/pending-support.ts). Only the mock dev server asks for these:
// one just sent, one support is fixing (with a new reply), and four resolved. Sending, replying,
// resolving and reopening change them in memory until the page reloads.

const ME = "Kemi Adewale";
const SUPPORT = "DocuHealth Support";
const AGENT = "Amaka O.";

const daysAgo = (days: number, hour: number, minute: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

type Attachment = { name: string; size: number };
type Message = {
  id: string;
  from: "facility" | "support";
  sender: string;
  mine: boolean;
  sentAt: string;
  body: string;
  attachment: Attachment | null;
};
type Ticket = {
  id: string;
  title: string;
  category: string;
  urgency: string;
  status: "submitted" | "in_progress" | "resolved";
  submittedBy: string;
  submittedAt: string;
  updatedAt: string;
  updatedBy: string;
  newReply: boolean;
  description: string;
  submitterRole: string;
  followUpEmail: string;
  emailReplies: boolean;
  attachment: Attachment | null;
  reviewedAt: string | null;
  fixedAt: string | null;
  fixNote: string | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
  messages: Message[];
};

let nextMessage = 1;
const said = (
  from: Message["from"],
  sender: string,
  sentAt: string,
  body: string,
  attachment: Attachment | null = null,
): Message => ({
  id: `m${nextMessage++}`,
  from,
  sender,
  mine: sender === ME,
  sentAt,
  body,
  attachment,
});

/** A ticket just sent, then whatever has happened to it since. */
function ticket(
  sent: Pick<Ticket, "id" | "title" | "category" | "urgency" | "submittedAt" | "description"> &
    Partial<Ticket>,
  later: Message[] = [],
): Ticket {
  const submittedBy = sent.submittedBy ?? ME;
  const last = later.at(-1);
  return {
    status: "submitted",
    submittedBy,
    submitterRole: "Admin",
    followUpEmail: `${submittedBy
      .replace(/^Dr\. /, "")
      .replace(" ", ".")
      .toLowerCase()}@luth.example.com`,
    emailReplies: true,
    updatedAt: last?.sentAt ?? sent.submittedAt,
    updatedBy: last ? (last.from === "support" ? SUPPORT : last.sender) : submittedBy,
    newReply: false,
    attachment: null,
    reviewedAt: null,
    fixedAt: null,
    fixNote: null,
    resolvedAt: null,
    resolvedBy: null,
    ...sent,
    messages: [
      said("facility", submittedBy, sent.submittedAt, sent.description, sent.attachment),
      ...later,
    ],
  };
}

/** The older tickets, each answered once and closed by support. */
const closed = (
  sent: Parameters<typeof ticket>[0],
  resolvedAt: string,
  fixNote: string,
  answer: string,
) =>
  ticket(
    {
      ...sent,
      status: "resolved",
      reviewedAt: resolvedAt,
      fixedAt: resolvedAt,
      fixNote,
      resolvedAt,
      resolvedBy: SUPPORT,
    },
    [said("support", AGENT, resolvedAt, answer)],
  );

const tickets: Ticket[] = [
  ticket({
    id: "108169887",
    title: "Unable to access patient records",
    category: "patient_records",
    urgency: "high",
    submittedAt: daysAgo(0, 0, 22),
    description:
      "Opening any patient’s records shows a blank page for our doctors since this morning. Checking in still works.",
  }),
  ticket(
    {
      id: "108169854",
      title: "Issue with appointment scheduling",
      category: "appointments",
      urgency: "high",
      status: "in_progress",
      submittedAt: daysAgo(3, 10, 12),
      newReply: true,
      description:
        "Patients booked for Tuesday are showing on Wednesday in the appointment calendar. It started after yesterday’s update and affects all doctors.",
      attachment: { name: "calendar-view.png", size: 240 * 1024 },
      reviewedAt: daysAgo(3, 14, 30),
      fixNote: "We found a time-zone issue and are rolling out a fix",
    },
    [
      said(
        "support",
        AGENT,
        daysAgo(3, 14, 30),
        "Hi Kemi, thanks for reporting this. We’ve reproduced the issue on our side and our engineers are looking into it now.",
      ),
      said(
        "facility",
        ME,
        daysAgo(3, 14, 41),
        "Thank you. Should our staff keep booking appointments as normal in the meantime?",
      ),
      said(
        "support",
        AGENT,
        daysAgo(2, 12, 4),
        "Yes, please continue as normal. We found a time-zone issue in the calendar and are rolling out a fix today. We’ll update you here once it’s live.",
      ),
    ],
  ),
  ticket(
    {
      id: "108169812",
      title: "Lab results not updating",
      category: "lab_results",
      urgency: "medium",
      status: "resolved",
      submittedAt: daysAgo(9, 8, 45),
      description:
        "Results uploaded by the lab are not showing on patient records. Doctors see “Awaiting result” even after the lab marks the test as complete.",
      attachment: { name: "awaiting-result.png", size: 312 * 1024 },
      reviewedAt: daysAgo(9, 11, 0),
      fixedAt: daysAgo(8, 13, 20),
      fixNote: "A failing sync job was repaired",
      resolvedAt: daysAgo(6, 9, 40),
      resolvedBy: SUPPORT,
    },
    [
      said(
        "support",
        AGENT,
        daysAgo(9, 11, 0),
        "Hi Kemi, thanks for the screenshot. We can see results stuck on “Awaiting result” for your facility and we’re investigating.",
      ),
      said(
        "support",
        AGENT,
        daysAgo(8, 13, 20),
        "Update: a sync job was failing for your facility. We’ve repaired it and are pushing all pending results to patient records now.",
      ),
      said(
        "facility",
        ME,
        daysAgo(8, 15, 5),
        "Great, I can see results coming through for our doctors. I’ll confirm once everything is in.",
      ),
      said(
        "support",
        AGENT,
        daysAgo(6, 9, 40),
        "A sync job was failing for your facility. It’s fixed and all pending results have been pushed to patient records.",
      ),
    ],
  ),
  closed(
    {
      id: "108169790",
      title: "Staff account login issue",
      category: "staff_accounts",
      urgency: "low",
      submittedBy: "Dr. Hauwa Garba",
      submittedAt: daysAgo(13, 9, 5),
      description: "Two of our nurses can’t sign in after changing their phone numbers.",
    },
    daysAgo(12, 16, 15),
    "Both numbers were updated",
    "Both nurses’ new numbers are on their accounts now, so their codes will arrive.",
  ),
  closed(
    {
      id: "108169744",
      title: "Wallet top-up not reflecting",
      category: "wallet",
      urgency: "medium",
      submittedAt: daysAgo(20, 14, 30),
      description: "We topped up by transfer yesterday and the balance hasn’t changed.",
    },
    daysAgo(19, 11, 2),
    "The transfer was matched to your wallet",
    "Your transfer has been matched and the balance is up to date.",
  ),
  closed(
    {
      id: "108169701",
      title: "Messages not delivering to patients",
      category: "messages",
      urgency: "high",
      submittedBy: "Esther Ibe",
      submittedAt: daysAgo(27, 8, 10),
      description: "Patients say they aren’t getting the messages our front desk sends.",
    },
    daysAgo(26, 15, 30),
    "Delivery was restored",
    "Message delivery was down for a few hours. It’s back, and delayed messages have gone out.",
  ),
];

let nextId = 108169901;

/** When each period starts, as `src/lib/period.ts` has them: this week from Monday. */
function startOf(period: string | null) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (period === "today") return start;
  if (period === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return start;
  }
  if (period === "month") {
    start.setDate(1);
    return start;
  }
  return new Date(0);
}

const find = (id: unknown) => tickets.find((each) => each.id === id);
const notFound = () => HttpResponse.json({ detail: "Ticket not found" }, { status: 404 });

/** Adds a message from the signed-in admin, which updates the ticket. */
function reply(to: Ticket, body: string, attachment: Attachment | null = null) {
  const message = said("facility", ME, new Date().toISOString(), body, attachment);
  to.messages.push(message);
  to.updatedAt = message.sentAt;
  to.updatedBy = ME;
}

export const hospitalAdminSupportHandlers = [
  http.get(api(""), ({ request }) => {
    const query = new URL(request.url).searchParams;
    const search = (query.get("search") ?? "").replace(/^#/, "").toLowerCase();
    const from = startOf(query.get("period"));
    const found = tickets.filter(
      (each) =>
        (each.title.toLowerCase().includes(search) || each.id.includes(search)) &&
        new Date(each.updatedAt) >= from,
    );
    const resolved = found.filter((each) => each.status === "resolved");
    const open = found.filter((each) => each.status !== "resolved");
    const tab = query.get("tab");
    const listed = tab === "open" ? open : tab === "resolved" ? resolved : [...found];
    const direction = query.get("sort") === "oldest" ? 1 : -1;
    listed.sort((a, b) => direction * a.updatedAt.localeCompare(b.updatedAt));
    const size = Number(query.get("pageSize"));
    const start = (Number(query.get("page")) - 1) * size;
    return HttpResponse.json({
      items: listed.slice(start, start + size),
      total: listed.length,
      counts: { all: found.length, open: open.length, resolved: resolved.length },
    });
  }),

  http.post(api(""), async ({ request }) => {
    const body = (await request.json()) as Pick<
      Ticket,
      "title" | "category" | "urgency" | "description" | "attachment" | "emailReplies"
    >;
    const sent = ticket({
      ...body,
      id: String(nextId++),
      submittedAt: new Date().toISOString(),
    });
    tickets.unshift(sent);
    return HttpResponse.json(sent, { status: 201 });
  }),

  http.get(api("/:id"), ({ params }) => {
    const opened = find(params.id);
    if (!opened) return notFound();
    opened.newReply = false;
    return HttpResponse.json(opened);
  }),

  http.post(api("/:id/messages"), async ({ params, request }) => {
    const to = find(params.id);
    if (!to) return notFound();
    const body = (await request.json()) as { message: string; attachment: Attachment | null };
    reply(to, body.message, body.attachment);
    return HttpResponse.json(to);
  }),

  http.post(api("/:id/resolve"), ({ params }) => {
    const done = find(params.id);
    if (!done) return notFound();
    const now = new Date().toISOString();
    Object.assign(done, {
      status: "resolved",
      resolvedAt: now,
      resolvedBy: ME,
      updatedAt: now,
      updatedBy: ME,
    });
    return HttpResponse.json(done);
  }),

  http.post(api("/:id/reopen"), async ({ params, request }) => {
    const back = find(params.id);
    if (!back) return notFound();
    const { message } = (await request.json()) as { message: string };
    reply(back, message);
    Object.assign(back, {
      status: "in_progress",
      reviewedAt: back.reviewedAt ?? back.updatedAt,
      fixedAt: null,
      fixNote: "You reopened this ticket. Support will pick it up again",
      resolvedAt: null,
      resolvedBy: null,
    });
    return HttpResponse.json(back);
  }),
];
