import { HttpResponse, http } from "msw";
import { env } from "@/env";

const root = `${env.VITE_API_URL}/api/pending`;
/** The hospital's side (src/features/hospital-admin/api/pending-support.ts). */
const api = (path: string) => `${root}/facility/support/tickets${path}`;
/** DocuHealth's side (src/features/support-desk/api/pending-desk.ts). */
const desk = (path: string) => `${root}/support-desk${path}`;

// TODO(api): demo support tickets between hospitals and the DocuHealth team, read by both sides
// from one list. Only the mock dev server asks for these. The signed-in hospital (LUTH) has one
// just sent, one being fixed and four resolved; the support desk sees those with four other
// hospitals', 24 in all. Changes last until the page reloads. The two sites are different origins,
// so each browser tab has its own copy: a reply sent on one doesn't reach the other.

/** Who's signed in on each side. */
const ME = "Kemi Adewale";
const ME_SUPPORT = "Obed A.";
const SUPPORT = "DocuHealth Support";
const AGENT = "Amaka O.";

type Hospital = {
  id: string;
  name: string;
  city: string;
  contact: string;
  email: string;
  plan: "enterprise" | "standard";
};
const luth: Hospital = {
  id: "luth",
  name: "Lagos University Teaching Hospital",
  city: "Lagos",
  contact: "Folake Adeleke",
  email: "records@luth.example.com",
  plan: "enterprise",
};
const jarus: Hospital = {
  id: "jarus",
  name: "Jarus Hospital",
  city: "Abuja",
  contact: "Dr. Aisha Bello",
  email: "it@jarus.example.com",
  plan: "standard",
};
const reddington: Hospital = {
  id: "reddington",
  name: "Reddington Hospital",
  city: "Lagos",
  contact: "Dr. Kelechi Nwosu",
  email: "it@reddington.example.com",
  plan: "enterprise",
};
const uch: Hospital = {
  id: "uch",
  name: "University College Hospital",
  city: "Ibadan",
  contact: "Yusuf Bello",
  email: "records@uch.example.com",
  plan: "standard",
};
const eko: Hospital = {
  id: "eko",
  name: "Eko Hospital",
  city: "Lagos",
  contact: "Ngozi Umeh",
  email: "info@eko.example.com",
  plan: "standard",
};
const hospitals = [jarus, luth, reddington, uch, eko];

const daysAgo = (days: number, hour: number, minute: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

type Attachment = { name: string; size: number };
type Message = {
  id: string;
  from: "facility" | "support";
  sender: string;
  sentAt: string;
  body: string;
  attachment: Attachment | null;
};
type Ticket = {
  id: string;
  hospital: Hospital;
  /** Who at DocuHealth picked it up. */
  assignee: string | null;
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
  const hospital = sent.hospital ?? luth;
  return {
    hospital,
    // Whoever answered first.
    assignee: later.find(({ from }) => from === "support")?.sender ?? null,
    status: "submitted",
    submittedBy,
    submitterRole: "Admin",
    followUpEmail: `${submittedBy
      .replace(/^Dr\. /, "")
      .replace(" ", ".")
      .toLowerCase()}@${hospital.email.split("@")[1]}`,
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
  agent = AGENT,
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
    [said("support", agent, resolvedAt, answer)],
  );

/** Another hospital's, picked up and answered; the hospital may have written back since. */
function working(hospital: Hospital, id: string, title: string, category: string, days: number) {
  const seen = daysAgo(days - 1, 9, 30);
  const mine = Number(id) % 2 === 0;
  return ticket(
    {
      id,
      hospital,
      title,
      category,
      urgency: days > 7 ? "low" : "medium",
      status: "in_progress",
      submittedBy: hospital.contact,
      submittedAt: daysAgo(days, 15, 30),
      description: `${title}. Please help, it slows our team down every day.`,
      reviewedAt: seen,
    },
    [
      said(
        "support",
        mine ? ME_SUPPORT : AGENT,
        seen,
        "Thanks for telling us. We can see it on our side and we’re working on it.",
      ),
      ...(mine
        ? [said("facility", hospital.contact, daysAgo(days - 2, 16, 5), "Is there any news?")]
        : []),
    ],
  );
}

/** Another hospital's, answered and closed the next day. */
const fixed = (hospital: Hospital, id: string, title: string, category: string, days: number) =>
  closed(
    {
      id,
      hospital,
      title,
      category,
      urgency: days % 3 === 0 ? "high" : days % 2 === 0 ? "low" : "medium",
      submittedBy: hospital.contact,
      submittedAt: daysAgo(days, 9, 15),
      description: `${title}. It started this week.`,
    },
    daysAgo(days - 1, 14, 40),
    "Fixed in the latest update",
    "This is fixed now. Please refresh the page and let us know if you still see it.",
    days % 2 === 0 ? ME_SUPPORT : AGENT,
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

  // The other hospitals', which only the support desk sees.
  ticket({
    id: "108169899",
    hospital: jarus,
    title: "Nobody on the front desk can sign in",
    category: "staff_accounts",
    urgency: "high",
    submittedBy: "Esther Ibe",
    submittedAt: minutesAgo(38),
    description:
      "All three receptionists get “Invalid login credentials” since we reset their passwords this morning.",
  }),
  ticket({
    id: "108169895",
    hospital: eko,
    title: "Referral letter PDF cuts off the barcode",
    category: "patient_records",
    urgency: "medium",
    submittedBy: "Ngozi Umeh",
    submittedAt: minutesAgo(64),
    description: "The barcode at the bottom of printed referral letters is cut in half.",
    attachment: { name: "referral-letter.pdf", size: 96 * 1024 },
  }),
  ticket(
    {
      id: "108169874",
      hospital: jarus,
      title: "Reminders go out a day late",
      category: "appointments",
      urgency: "medium",
      status: "in_progress",
      submittedBy: "Esther Ibe",
      submittedAt: daysAgo(4, 10, 12),
      description:
        "Patients booked for Tuesday get their reminder on Tuesday evening. It started after last week’s update and affects all doctors.",
      attachment: { name: "calendar-view.png", size: 218 * 1024 },
      reviewedAt: daysAgo(4, 14, 30),
      fixNote: "We found a time-zone issue and are rolling out a fix",
    },
    [
      said(
        "support",
        ME_SUPPORT,
        daysAgo(4, 14, 30),
        "Hi Esther, thanks for reporting this. We’ve reproduced the issue on our side and our engineers are looking into it now.",
      ),
      said(
        "support",
        ME_SUPPORT,
        daysAgo(3, 11, 20),
        "Quick update: we found a time-zone issue in the reminders and are rolling out a fix today. I’ll update you here once it’s live.",
      ),
      said(
        "facility",
        "Esther Ibe",
        daysAgo(3, 12, 4),
        "Thank you. Should our staff keep booking appointments as normal in the meantime?",
      ),
    ],
  ),
  working(reddington, "108169861", "Nurse accounts locked after reset", "staff_accounts", 5),
  working(uch, "108169848", "Scan images take minutes to open", "radiology_results", 6),
  working(eko, "108169840", "Wallet balance differs from the statement", "wallet", 7),
  working(jarus, "108169833", "Same patient registered twice", "patient_records", 8),
  working(reddington, "108169826", "Lab units missing on printouts", "lab_results", 8),
  fixed(uch, "108169809", "Lab results missing from timelines", "lab_results", 10),
  fixed(eko, "108169801", "Can’t change a doctor’s working hours", "appointments", 12),
  fixed(jarus, "108169786", "Staff member left but still has access", "staff_accounts", 14),
  fixed(reddington, "108169775", "Patient photo won’t upload", "patient_records", 16),
  fixed(uch, "108169763", "Duplicate wallet charge", "wallet", 18),
  fixed(eko, "108169752", "Radiology report opens blank", "radiology_results", 19),
  fixed(reddington, "108169738", "Appointment list doesn’t load", "appointments", 21),
  fixed(jarus, "108169726", "Chat with a patient disappeared", "messages", 23),
  fixed(uch, "108169719", "Wrong ward on the admission form", "other", 25),
  fixed(eko, "108169708", "Old visits missing after the move", "patient_records", 26),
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

/** The hospital signed in on the hospital site sees only its own. */
const ownFind = (id: unknown) =>
  tickets.find((each) => each.id === id && each.hospital.id === luth.id);
const find = (id: unknown) => tickets.find((each) => each.id === id);
const notFound = () => HttpResponse.json({ detail: "Ticket not found" }, { status: 404 });

const withMine = (messages: Message[], me: string) =>
  messages.map((message) => ({ ...message, mine: message.sender === me }));

/** A ticket as the hospital reads it. */
const forHospital = ({ hospital: _hospital, assignee: _assignee, ...ticket }: Ticket) => ({
  ...ticket,
  messages: withMine(ticket.messages, ME),
});

/** A ticket as the support desk reads it. */
const forDesk = ({ newReply: _newReply, assignee, hospital, ...ticket }: Ticket) => ({
  ...ticket,
  hospital: { id: hospital.id, name: hospital.name, city: hospital.city, plan: hospital.plan },
  assignee: assignee && { name: assignee, mine: assignee === ME_SUPPORT },
  // Until someone at DocuHealth answers, not only until it's read.
  hospitalReplied: ticket.status === "in_progress" && ticket.messages.at(-1)?.from === "facility",
  messages: withMine(ticket.messages, ME_SUPPORT),
});

/** Adds a message from either side, which updates the ticket. */
function reply(to: Ticket, from: Message["from"], body: string, attachment?: Attachment | null) {
  const mine = from === "facility";
  const message = said(from, mine ? ME : ME_SUPPORT, new Date().toISOString(), body, attachment);
  to.messages.push(message);
  to.updatedAt = message.sentAt;
  to.updatedBy = mine ? ME : SUPPORT;
}

/** Someone at DocuHealth starts on it: from then it's under review, and theirs. */
function pickUp(ticket: Ticket) {
  ticket.reviewedAt ??= new Date().toISOString();
  ticket.assignee ??= ME_SUPPORT;
}

/** One page of a list, by its last update, with the total. */
function pageOf<T>(list: T[], query: URLSearchParams, at: (item: T) => string) {
  const direction = query.get("sort") === "oldest" ? 1 : -1;
  const sorted = list.toSorted((a, b) => direction * at(a).localeCompare(at(b)));
  const size = Number(query.get("pageSize"));
  const start = (Number(query.get("page")) - 1) * size;
  return { items: sorted.slice(start, start + size), total: list.length };
}

const isResolved = (each: Ticket) => each.status === "resolved";
const isNew = (each: Ticket) => each.status === "submitted";
const isInProgress = (each: Ticket) => each.status === "in_progress";
const searchOf = (query: URLSearchParams) =>
  (query.get("search") ?? "").replace(/^#/, "").toLowerCase();

export const facilityTicketHandlers = [
  http.get(api(""), ({ request }) => {
    const query = new URL(request.url).searchParams;
    const search = searchOf(query);
    const from = startOf(query.get("period"));
    const found = tickets.filter(
      (each) =>
        each.hospital.id === luth.id &&
        (each.title.toLowerCase().includes(search) || each.id.includes(search)) &&
        new Date(each.updatedAt) >= from,
    );
    const resolved = found.filter(isResolved);
    const open = found.filter((each) => !isResolved(each));
    const tab = query.get("tab");
    const listed = tab === "open" ? open : tab === "resolved" ? resolved : found;
    const { items, total } = pageOf(listed, query, (each) => each.updatedAt);
    return HttpResponse.json({
      items: items.map(forHospital),
      total,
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
    return HttpResponse.json(forHospital(sent), { status: 201 });
  }),

  http.get(api("/:id"), ({ params }) => {
    const opened = ownFind(params.id);
    if (!opened) return notFound();
    opened.newReply = false;
    return HttpResponse.json(forHospital(opened));
  }),

  http.post(api("/:id/messages"), async ({ params, request }) => {
    const to = ownFind(params.id);
    if (!to) return notFound();
    const body = (await request.json()) as { message: string; attachment: Attachment | null };
    reply(to, "facility", body.message, body.attachment);
    return HttpResponse.json(forHospital(to));
  }),

  http.post(api("/:id/resolve"), ({ params }) => {
    const done = ownFind(params.id);
    if (!done) return notFound();
    const now = new Date().toISOString();
    Object.assign(done, {
      status: "resolved",
      resolvedAt: now,
      resolvedBy: ME,
      updatedAt: now,
      updatedBy: ME,
    });
    return HttpResponse.json(forHospital(done));
  }),

  http.post(api("/:id/reopen"), async ({ params, request }) => {
    const back = ownFind(params.id);
    if (!back) return notFound();
    const { message } = (await request.json()) as { message: string };
    reply(back, "facility", message);
    Object.assign(back, {
      status: "in_progress",
      reviewedAt: back.reviewedAt ?? back.updatedAt,
      fixedAt: null,
      fixNote: "The hospital reopened this ticket. Support will pick it up again",
      resolvedAt: null,
      resolvedBy: null,
    });
    return HttpResponse.json(forHospital(back));
  }),

  // DocuHealth's support desk.
  http.get(desk("/overview"), ({ request }) => {
    const from = startOf(new URL(request.url).searchParams.get("period"));
    const sent = tickets.filter((each) => new Date(each.submittedAt) >= from);
    const waiting = tickets
      .filter((each) => isNew(each) || forDesk(each).hospitalReplied)
      // The most urgent first, then whoever has waited longest.
      .toSorted(
        (a, b) =>
          URGENCIES.indexOf(a.urgency) - URGENCIES.indexOf(b.urgency) ||
          a.updatedAt.localeCompare(b.updatedAt),
      );
    return HttpResponse.json({
      total: { count: sent.length, change: 19 },
      resolved: { count: sent.filter(isResolved).length, change: -2 },
      inProgress: { count: sent.filter(isInProgress).length, change: 19 },
      unresolved: { count: sent.filter(isNew).length, change: 5 },
      attention: waiting.slice(0, 5).map(forDesk),
    });
  }),

  http.get(desk("/issue-types"), ({ request }) => {
    const month = new URL(request.url).searchParams.get("month") ?? "";
    const counts = new Map<string, number>();
    for (const { submittedAt, category } of tickets) {
      const sent = new Date(submittedAt);
      const sentIn = `${sent.getFullYear()}-${String(sent.getMonth() + 1).padStart(2, "0")}`;
      if (sentIn === month) counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return HttpResponse.json(
      [...counts]
        .map(([category, count]) => ({ category, count }))
        .toSorted((a, b) => b.count - a.count),
    );
  }),

  http.get(desk("/tickets"), ({ request }) => {
    const query = new URL(request.url).searchParams;
    const search = searchOf(query);
    const hospital = query.get("hospital");
    const found = tickets.filter(
      (each) =>
        (!hospital || each.hospital.id === hospital) &&
        [each.title, each.id, each.hospital.name].some((text) =>
          text.toLowerCase().includes(search),
        ),
    );
    const tabs = {
      all: found,
      new: found.filter(isNew),
      in_progress: found.filter(isInProgress),
      resolved: found.filter(isResolved),
    };
    const tab = (query.get("tab") ?? "all") as keyof typeof tabs;
    const { items, total } = pageOf(tabs[tab], query, (each) => each.updatedAt);
    return HttpResponse.json({
      items: items.map(forDesk),
      total,
      counts: Object.fromEntries(Object.entries(tabs).map(([key, list]) => [key, list.length])),
    });
  }),

  http.get(desk("/tickets/:id"), ({ params }) => {
    const opened = find(params.id);
    return opened ? HttpResponse.json(forDesk(opened)) : notFound();
  }),

  http.post(desk("/tickets/:id/messages"), async ({ params, request }) => {
    const to = find(params.id);
    if (!to) return notFound();
    const body = (await request.json()) as { message: string; attachment: Attachment | null };
    reply(to, "support", body.message, body.attachment);
    pickUp(to);
    if (isNew(to)) to.status = "in_progress";
    to.newReply = true;
    return HttpResponse.json(forDesk(to));
  }),

  http.post(desk("/tickets/:id/status"), async ({ params, request }) => {
    const changed = find(params.id);
    if (!changed) return notFound();
    const { status, note } = (await request.json()) as { status: Ticket["status"]; note: string };
    const now = new Date().toISOString();
    if (status === "submitted") {
      Object.assign(changed, { reviewedAt: null, assignee: null, fixNote: null });
    } else {
      pickUp(changed);
      changed.fixNote = note || changed.fixNote;
    }
    const done = status === "resolved";
    Object.assign(changed, {
      status,
      fixedAt: done ? now : null,
      resolvedAt: done ? now : null,
      resolvedBy: done ? SUPPORT : null,
      updatedAt: now,
      updatedBy: SUPPORT,
      newReply: true,
    });
    return HttpResponse.json(forDesk(changed));
  }),

  http.get(desk("/hospitals"), ({ request }) => {
    const query = new URL(request.url).searchParams;
    const search = searchOf(query);
    const plan = query.get("plan");
    const found = hospitals
      .map(hospitalRow)
      .filter(
        (each) =>
          (!plan || each.plan === plan) &&
          [each.name, each.city, each.contact, each.email].some((text) =>
            text.toLowerCase().includes(search),
          ),
      );
    const tabs = {
      all: found,
      open: found.filter((each) => each.openTickets > 0),
      enterprise: found.filter((each) => each.plan === "enterprise"),
      standard: found.filter((each) => each.plan === "standard"),
    };
    const tab = (query.get("tab") ?? "all") as keyof typeof tabs;
    return HttpResponse.json({
      ...pageOf(tabs[tab], query, (each) => each.lastTicketAt ?? ""),
      counts: Object.fromEntries(Object.entries(tabs).map(([key, list]) => [key, list.length])),
    });
  }),

  http.get(desk("/hospitals/:id"), ({ params }) => {
    const hospital = hospitals.find((each) => each.id === params.id);
    return hospital ? HttpResponse.json(hospitalRow(hospital)) : notFound();
  }),
];

const URGENCIES = ["high", "medium", "low"];

/** A hospital with what its tickets add up to. */
function hospitalRow(hospital: Hospital) {
  const own = tickets.filter((each) => each.hospital.id === hospital.id);
  return {
    ...hospital,
    openTickets: own.filter((each) => !isResolved(each)).length,
    totalTickets: own.length,
    lastTicketAt:
      own
        .map((each) => each.submittedAt)
        .toSorted()
        .at(-1) ?? null,
  };
}
