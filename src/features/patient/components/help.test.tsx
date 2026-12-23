import { useMutation } from "@tanstack/react-query";
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as Sharing from "@/features/patient/api/sharing";
import type { AccessEvent } from "@/features/patient/api/sharing";
import type * as Pending from "@/features/patient/api/pending-support";
import type { NewReport, SupportReport } from "@/features/patient/api/pending-support";
import { FaqsPage } from "@/features/patient/components/faqs-page";
import { HelpPage } from "@/features/patient/components/help-page";
import { ReportChange } from "@/features/patient/components/patient-ui";
import { ReportDetails } from "@/features/patient/components/report-details";
import { ReportProblemPage } from "@/features/patient/components/report-problem-page";
import { useAuthStore } from "@/stores/auth-store";
import { pickOption, renderWithRouter } from "@/test/render";

// Help & support is TODO(api) and empty off the mock dev server, so reports (and the sharing
// access history the access report picks from) are handed to the pending queries here, and
// sending answers with a reference as the mock server would.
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
        mutationFn: ({ accessId: _accessId, ...report }: NewReport) => {
          pending.sent.push({ ...report, accessId: _accessId });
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
  record: null,
  facility: null,
  problem: null,
  who: null,
  when: null,
  message: "I paid my bill on Monday but it still shows as owed.",
  attachments: ["receipt.pdf"],
  device: null,
  notes: [],
  forwardedAt: "2026-11-03T14:20:00",
  reviewedAt: null,
  resolvedAt: null,
};

const lipid: SupportReport = {
  ...payment,
  id: "rp-20481",
  reference: "RP-20481",
  kind: "incorrect",
  title: "Wrong date on Lipid profile",
  sentAt: "2026-11-02T09:14:00",
  topic: null,
  record: "Lipid profile · 12 Oct",
  facility: "ABC Hospital",
  problem: "Wrong date",
  message: "The test was done on 3 Aug, not 12 Oct.",
  attachments: [],
  forwardedAt: "2026-11-02T09:20:00",
  reviewedAt: null,
  resolvedAt: null,
};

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
    pending.reports = [payment, lipid, froze];
    renderWithRouter(<HelpPage />);
    const list = await screen.findByRole("list", { name: "Your reports" });
    const rows = within(list).getAllByRole("link");
    expect(rows[0]).toHaveTextContent("Payment not showingSP-10417 · Sent 3 Nov 2026In progress");
    expect(rows[1]).toHaveTextContent(
      "Wrong date on Lipid profileRP-20481 · Sent 2 Nov 2026In review",
    );
    expect(rows[1]).toHaveAttribute("href", "/patient/help/reports/rp-20481");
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
    pending.reports = [payment, lipid, froze];
    renderWithRouter(<ReportProblemPage opened={null} onOpen={() => {}} />);
    const history = await screen.findByRole("list", { name: "Report history" });
    const rows = within(history).getAllByRole("link");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Wrong date on Lipid profileRP-20481 · Sent 2 NovIn review");
    expect(rows[1]).toHaveTextContent(
      "App froze on Bills & paymentsRP-20317 · Sent 18 OctResolved",
    );
  });

  it("asks for the page's dialog when a problem is picked", async () => {
    const onOpen = vi.fn();
    const { user } = renderWithRouter(<ReportProblemPage opened={null} onOpen={onOpen} />);
    await user.click(await screen.findByRole("button", { name: /Someone accessed my record/ }));
    expect(onOpen).toHaveBeenCalledWith("access");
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
      <ReportProblemPage opened="access" accessId="ev-1" onOpen={() => {}} />,
    );
    const dialog = await screen.findByRole("dialog", { name: "Unexpected access" });
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText("Choose what we should do")).toBeInTheDocument();
    await user.click(within(dialog).getByLabelText(/What should we do/));
    await pickOption("Stop their access to my record");
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("dialog", { name: "Report sent!" })).toBeInTheDocument();
    expect(pending.sent).toEqual([
      expect.objectContaining({
        kind: "access",
        title: "Unknown access by Dr. John Doe",
        who: "Dr. John Doe",
        facility: "LUTH",
        when: "2026-09-28T14:17:00",
        problem: "Stop their access to my record",
        accessId: "ev-1",
      }),
    ]);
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

  it("sends a wrong record to its facility, and adds more while it's in review", async () => {
    pending.reports = [lipid];
    const { user } = renderWithRouter(<ReportDetails reportId="rp-20481" />);
    const progress = await screen.findByRole("region", { name: "Progress" });
    expect(
      within(progress)
        .getAllByRole("listitem")
        .map((step) => step.textContent),
    ).toEqual([
      "Report sent (done)2 Nov, 9:14 AM",
      "Sent to ABC Hospital (done)2 Nov, 9:20 AM",
      "Facility is checking your record (now)Usually takes up to 5 working days",
      "ResolvedWe’ll tell you what changed",
    ]);
    expect(screen.getByText("In review")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your report" })).toHaveTextContent(
      "ProblemWrong date",
    );

    // Off the mock server, adding to a report isn't available yet.
    await user.click(screen.getByRole("button", { name: "Add more information" }));
    const dialog = await screen.findByRole("dialog", { name: "Add more information" });
    await user.type(within(dialog).getByLabelText(/What would you like to add/), "It was 3 Aug");
    await user.click(within(dialog).getByRole("button", { name: "Add to report" }));
    expect(await screen.findByText(/Adding to a report isn’t available yet/)).toBeInTheDocument();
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
  it("opens Wrong information with the record chosen, and sends it", async () => {
    const { user } = renderWithRouter(
      <ReportChange
        prefill={{
          record: {
            id: "lab-1",
            name: "Lipid profile",
            kind: "Lab result",
            facility: "ABC Hospital",
            at: "2026-10-12T10:00:00",
          },
        }}
      />,
    );
    await user.click(await screen.findByRole("button", { name: "Report a change" }));
    const dialog = await screen.findByRole("dialog", { name: "Wrong information" });
    expect(dialog).toHaveTextContent("Lipid profileLab result · ABC Hospital · 12 Oct");
    expect(within(dialog).getByRole("button", { name: "Change" })).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Wrong date" }));
    await user.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("dialog", { name: "Report sent!" })).toHaveTextContent(
      "RP-20482",
    );
    expect(pending.sent).toEqual([
      expect.objectContaining({
        kind: "incorrect",
        title: "Wrong date on Lipid profile",
        record: "Lipid profile · 12 Oct",
        facility: "ABC Hospital",
        problem: "Wrong date",
      }),
    ]);
  });
});
