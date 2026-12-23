import { useMutation } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import type * as Sharing from "@/features/patient/api/sharing";
import type { AccessEvent } from "@/features/patient/api/sharing";
import type * as Pending from "@/features/patient/api/pending-support";
import type { NewReport, SupportReport } from "@/features/patient/api/pending-support";
import { FaqsPage } from "@/features/patient/components/faqs-page";
import { HelpPage } from "@/features/patient/components/help-page";
import { ReportChange } from "@/features/patient/components/patient-ui";
import { ReportDetails } from "@/features/patient/components/report-details";
import { ReportProblemPage } from "@/features/patient/components/report-problem-page";
import { server } from "@/mocks/node";
import { useAuthStore } from "@/stores/auth-store";
import { pickOption, renderWithRouter } from "@/test/render";

// Messages to support and app problems are TODO(api) and empty off the mock dev server, so they
// (and the access history a report picks from) are handed to their queries here, and sending
// answers with a reference as the mock server would. The API's reports come from `tickets`.
const pending = vi.hoisted(() => ({
  reports: [] as unknown[],
  sent: [] as unknown[],
  history: [] as unknown[],
}));

vi.mock("@/features/patient/api/sharing", async (importOriginal) => {
  const actual = await importOriginal<typeof Sharing>();
  return {
    ...actual,
    accessHistoryQuery: () => ({
      ...actual.accessHistoryQuery(),
      // The real query reads a page: hand it one.
      queryFn: () =>
        Promise.resolve({ total: pending.history.length, items: pending.history as AccessEvent[] }),
    }),
  };
});

vi.mock("@/features/patient/api/pending-support", async (importOriginal) => {
  const actual = await importOriginal<typeof Pending>();
  return {
    ...actual,
    supportReportsQuery: () => ({
      ...actual.supportReportsQuery(),
      queryFn: () => Promise.resolve({ reports: pending.reports as SupportReport[] }),
    }),
    useSendReport: () =>
      useMutation({
        mutationFn: (report: NewReport) => {
          pending.sent.push(report);
          const message = report.kind === "message";
          return Promise.resolve({
            ...report,
            id: message ? "sp-10417" : "rp-20482",
            reference: message ? "SP-10417" : "RP-20482",
            sentAt: "2026-11-03T14:14:00",
            notes: [],
            forwardedAt: "2026-11-03T14:20:00",
            reviewedAt: null,
            resolvedAt: null,
          } satisfies SupportReport);
        },
      }),
  };
});

const payment: SupportReport = {
  id: "sp-10417",
  reference: "SP-10417",
  kind: "message",
  title: "Payment not showing",
  sentAt: "2026-11-03T14:14:00",
  topic: "Bills & payments",
  message: "I paid my bill on Monday but it still shows as owed.",
  attachments: ["receipt.pdf"],
  device: null,
  notes: [],
  forwardedAt: "2026-11-03T14:20:00",
  reviewedAt: null,
  resolvedAt: null,
};

const api = (path: string) => `${env.VITE_API_URL}/api/support/tickets/mine${path}`;

/** The API's report about a lipid profile: ABC Hospital is checking it. */
const lipid = {
  sqid: "tk-lipid",
  reference: "RP-20481736",
  kind: "incorrect_information",
  status: "under_review",
  problem: "wrong_date",
  record_label: "Lipid profile",
  facility_info: { sqid: "hosp-abc", name: "ABC Hospital" },
  created_at: "2026-11-02T09:14:00",
  under_review_at: "2026-11-02T11:20:00",
  resolved_at: null,
  withdrawn_at: null,
  message: "The test was done on 3 Aug, not 12 Oct.",
  handler: "facility",
  about_profile: false,
  record_info: {
    sqid: "ev-lipid",
    record_type: "lab_test_result",
    created_at: "2026-10-12T10:00:00",
  },
  access_entry_info: null,
  attachments: [],
  resolution_note: "",
};

/** What the API holds, and what was sent to it. */
let tickets: Record<string, unknown>[] = [];
let filed: unknown[] = [];

const froze: SupportReport = {
  ...payment,
  id: "rp-20317",
  reference: "RP-20317",
  kind: "problem",
  title: "App froze on Bills & payments",
  sentAt: "2026-10-18T16:40:00",
  reviewedAt: "2026-10-19T09:00:00",
  resolvedAt: "2026-10-20T09:30:00",
};

const doeAccess: AccessEvent = {
  id: "ev-1",
  action: "record_viewed",
  viewer: { name: "Dr. John Doe", role: "Doctor" },
  actor: null,
  byPatient: false,
  facility: "LUTH",
  facilityId: "hosp-luth",
  shareId: "share-1",
  viaShare: true,
  kind: null,
  shareReason: null,
  at: "2026-09-28T14:17:00",
};

beforeEach(() => {
  pending.reports = [];
  pending.sent = [];
  pending.history = [];
  tickets = [];
  filed = [];
  server.use(
    http.get(api(""), () => HttpResponse.json({ count: tickets.length, results: tickets })),
    http.get(api("/:sqid"), ({ params }) => {
      if (params.sqid === "options") return;
      const ticket = tickets.find(({ sqid }) => sqid === params.sqid);
      return ticket
        ? HttpResponse.json(ticket)
        : HttpResponse.json({ detail: "Not found." }, { status: 404 });
    }),
    http.post(api(""), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      filed.push(body);
      return HttpResponse.json(
        { ...lipid, ...body, sqid: "tk-new", reference: "RP-20482001", status: "sent" },
        { status: 201 },
      );
    }),
  );
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      role: "patient",
      hin: "1234567890123",
    },
  });
});

describe("Help & support", () => {
  it("lists the reports sent, with their status", async () => {
    pending.reports = [payment, froze];
    tickets = [lipid];
    renderWithRouter(<HelpPage />);
    const list = await screen.findByRole("list", { name: "Your reports" });
    const rows = within(list).getAllByRole("link");
    expect(rows[0]).toHaveTextContent("Payment not showingSP-10417 · Sent 3 Nov 2026In progress");
    expect(rows[1]).toHaveTextContent(
      "Wrong date on Lipid profileRP-20481736 · Sent 2 Nov 2026In review",
    );
    expect(rows[1]).toHaveAttribute("href", "/patient/help/reports/tk-lipid");
    expect(rows[2]).toHaveTextContent("Resolved");
    expect(screen.getByRole("link", { name: /Report a problem/ })).toHaveAttribute(
      "href",
      "/patient/help/report",
    );
    expect(screen.getByRole("note")).toHaveTextContent(
      "In an emergency, call 112 or go to the nearest hospital.",
    );
  });

  it("sends a message to support and shows its reference", async () => {
    const { user } = renderWithRouter(<HelpPage />);
    await user.click(await screen.findByRole("button", { name: /Contact support/ }));
    const touch = await screen.findByRole("dialog");
    expect(within(touch).getByRole("link", { name: /Call support/ })).toHaveAttribute(
      "href",
      "tel:+2348081988860",
    );
    expect(within(touch).getByRole("link", { name: /Email/ })).toHaveAttribute(
      "href",
      "mailto:support@docuhealthservices.net",
    );
    await user.click(within(touch).getByRole("button", { name: /Send us a message/ }));

    const dialog = await screen.findByRole("dialog", { name: "Send a message" });
    await user.click(within(dialog).getByRole("button", { name: "Send Message" }));
    expect(await within(dialog).findByText("Choose what it’s about")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Bills & payments" }));
    await user.type(within(dialog).getByLabelText(/Your message/), "Payment not showing");
    expect(within(dialog).getByText("19/150")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Send Message" }));

    const sent = await screen.findByRole("dialog", { name: "Message sent!" });
    expect(sent).toHaveTextContent("Your reference IDSP-10417");
    expect(pending.sent).toEqual([
      expect.objectContaining({
        kind: "message",
        topic: "Bills & payments",
        title: "Question about Bills & payments",
        message: "Payment not showing",
      }),
    ]);
  });
});

describe("FAQs & help articles", () => {
  it("filters the questions by the search", async () => {
    const { user } = renderWithRouter(<FaqsPage />);
    expect(await screen.findByText("What is a HIN?")).toBeInTheDocument();
    expect(screen.getByText(/choose Add a child/)).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: "Search questions" }), "proxy");
    expect(screen.getByText("What is a proxy?")).toBeInTheDocument();
    expect(screen.queryByText("What is a HIN?")).not.toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: "Search questions" }), " zebra");
    expect(screen.getByText("No questions match")).toBeInTheDocument();
  });
});

describe("Report a problem", () => {
  it("lists past reports, not messages, with their status", async () => {
    pending.reports = [payment, froze];
    tickets = [lipid];
    renderWithRouter(<ReportProblemPage opened={null} onOpen={() => {}} />);
    const history = await screen.findByRole("list", { name: "Report history" });
    const rows = within(history).getAllByRole("link");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(
      "Wrong date on Lipid profileRP-20481736 · Sent 2 NovIn review",
    );
    expect(rows[1]).toHaveTextContent(
      "App froze on Bills & paymentsRP-20317 · Sent 18 OctResolved",
    );
  });

  it("asks for the page's dialog when a problem is picked", async () => {
    const onOpen = vi.fn();
    const { user } = renderWithRouter(<ReportProblemPage opened={null} onOpen={onOpen} />);
    await user.click(await screen.findByRole("button", { name: /Someone accessed my record/ }));
    expect(onOpen).toHaveBeenCalledWith("unknown_access");
  });

  it("sends an app issue with the device details", async () => {
    const { user } = renderWithRouter(<ReportProblemPage opened="problem" onOpen={() => {}} />);
    const dialog = await screen.findByRole("dialog", { name: "App issue" });
    await user.click(within(dialog).getByRole("button", { name: "Sign in" }));
    await user.type(within(dialog).getByLabelText(/What happened/), "It froze");
    expect(within(dialog).getByRole("switch", { name: "Include device details" })).toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("dialog", { name: "Report sent!" })).toHaveTextContent(
      "RP-20482",
    );
    expect(pending.sent).toEqual([
      expect.objectContaining({
        kind: "problem",
        topic: "Sign in",
        title: "Problem with Sign in",
        message: "It froze",
        device: expect.any(String),
      }),
    ]);
  });

  it("reports access the patient didn't expect, picked from the access history", async () => {
    pending.history = [doeAccess, { ...doeAccess, id: "ev-me", byPatient: true }];
    const { user } = renderWithRouter(
      <ReportProblemPage opened="unknown_access" onOpen={() => {}} />,
    );
    const dialog = await screen.findByRole("dialog", { name: "Unexpected access" });
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(
      await within(dialog).findByText("Choose the access you didn’t expect"),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByLabelText(/Which access/));
    await pickOption("Dr. John Doe · LUTH · 28 Sep, 2:17 PM");
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("dialog", { name: "Report sent!" })).toHaveTextContent(
      "RP-20482001",
    );
    // Only this kind's own fields: the API refuses any other.
    expect(filed).toEqual([{ kind: "unknown_access", access_entry: "ev-1" }]);
  });

  it("says when it's been reported already, with a way to that report", async () => {
    pending.history = [doeAccess];
    server.use(
      http.post(api(""), () =>
        HttpResponse.json(
          { detail: "You already have an open report.", sqid: "tk-old", reference: "RP-111" },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderWithRouter(
      <ReportProblemPage opened="unknown_access" accessId="ev-1" onOpen={() => {}} />,
    );
    const dialog = await screen.findByRole("dialog", { name: "Unexpected access" });
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText(/RP-111 is still open/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "View report" })).toBeInTheDocument();
  });

  it("offers only what the API lets the patient report", async () => {
    server.use(
      http.get(api("/options"), () =>
        HttpResponse.json({
          kinds: [{ code: "incorrect_information", label: "Wrong information", about: ["record"] }],
          problems: [],
        }),
      ),
    );
    renderWithRouter(<ReportProblemPage opened={null} onOpen={() => {}} />);
    await screen.findByRole("button", { name: /Wrong information in my record/ });
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: /payment isn’t showing/ })).toBeNull(),
    );
    expect(screen.queryByRole("button", { name: /Someone accessed/ })).toBeNull();
  });
});

describe("Your report", () => {
  it("shows a support message's progress and what was sent", async () => {
    pending.reports = [payment];
    renderWithRouter(<ReportDetails reportId="sp-10417" />);
    expect(await screen.findByText("SP-10417 · Sent 3 Nov 2026, 2:14 PM")).toBeInTheDocument();
    const progress = screen.getByRole("region", { name: "Progress" });
    const steps = within(progress).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      "Report sent (done)3 Nov, 2:14 PM",
      "Support team is looking into it (now)3 Nov, 2:20 PM",
      "RepliedWe’ll notify you when they reply",
      "ResolvedWe’ll tell you what changed",
    ]);
    const sent = screen.getByRole("region", { name: "Your report" });
    expect(sent).toHaveTextContent("RecordBills & payments");
    expect(sent).toHaveTextContent("Attachmentreceipt.pdf");
    expect(screen.getByRole("button", { name: "Add more information" })).toBeInTheDocument();
  });

  it("shows how far the facility has got, and withdraws the report", async () => {
    tickets = [lipid];
    let withdrawn = false;
    server.use(
      http.post(api("/tk-lipid/withdraw"), () => {
        withdrawn = true;
        tickets = [{ ...lipid, status: "withdrawn", withdrawn_at: "2026-11-04T08:00:00" }];
        return HttpResponse.json(tickets[0]);
      }),
    );
    const { user } = renderWithRouter(<ReportDetails reportId="tk-lipid" />);
    const progress = await screen.findByRole("region", { name: "Progress" });
    expect(
      within(progress)
        .getAllByRole("listitem")
        .map((step) => step.textContent),
    ).toEqual([
      "Report sent (done)2 Nov, 9:14 AM",
      "ABC Hospital is looking into it (now)2 Nov, 11:20 AM",
      "ResolvedWe’ll tell you what they found",
    ]);
    expect(screen.getByRole("region", { name: "Your report" })).toHaveTextContent(
      "ProblemWrong date",
    );

    await user.click(screen.getByRole("button", { name: "Withdraw report" }));
    const confirm = await screen.findByRole("dialog", { name: "Withdraw this report?" });
    expect(withdrawn).toBe(false);
    await user.click(within(confirm).getByRole("button", { name: "Withdraw" }));
    expect(await screen.findByText("RP-20481736 is withdrawn.")).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: "Withdraw report" })).toBeNull(),
    );
  });

  it("shows the answer once it's resolved", async () => {
    tickets = [
      {
        ...lipid,
        status: "resolved",
        resolved_at: "2026-11-05T10:00:00",
        resolution_note: "We corrected the date to 3 August.",
      },
    ];
    renderWithRouter(<ReportDetails reportId="tk-lipid" />);
    expect(await screen.findByRole("region", { name: "Answer" })).toHaveTextContent(
      "We corrected the date to 3 August.",
    );
    expect(screen.queryByRole("button", { name: "Withdraw report" })).not.toBeInTheDocument();
  });

  it("has nothing more to add once resolved", async () => {
    pending.reports = [froze];
    renderWithRouter(<ReportDetails reportId="rp-20317" />);
    expect(await screen.findByText("Resolved", { selector: "span" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add more information" })).not.toBeInTheDocument();
  });

  it("says when the report isn't there", async () => {
    renderWithRouter(<ReportDetails reportId="nope" />);
    expect(await screen.findByText("Report not found")).toBeInTheDocument();
  });
});

describe("Report a change", () => {
  it("reports a record on the timeline, or the patient's own details", async () => {
    const { user } = renderWithRouter(<ReportChange />);
    await user.click(await screen.findByRole("button", { name: "Report a change" }));
    const dialog = await screen.findByRole("dialog", { name: "Wrong information" });
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText("Choose the record that’s wrong")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Choose" }));
    await user.click(await within(dialog).findByRole("button", { name: /Personal details/ }));
    await user.click(within(dialog).getByRole("button", { name: "Something else" }));
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText("Tell us what’s wrong")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Tell us more/), "I was born in 1991");
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));

    expect(await screen.findByRole("dialog", { name: "Report sent!" })).toBeInTheDocument();
    expect(filed).toEqual([
      {
        kind: "incorrect_information",
        about_profile: true,
        problem: "other",
        record_label: "Personal details",
        message: "I was born in 1991",
      },
    ]);
  });
});
