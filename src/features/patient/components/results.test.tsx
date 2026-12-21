import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as PendingResults from "@/features/patient/api/pending-results";
import type { LabReport } from "@/features/patient/api/pending-results";
import { LabTestDetails } from "@/features/patient/components/lab-test-details";
import { ResultValueDetails } from "@/features/patient/components/result-value-details";
import { TestResultsPage } from "@/features/patient/components/test-results-page";
import { env } from "@/env";
import { server } from "@/mocks/node";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// The tests come from `GET /api/lab/test-order-items/mine`, set per test here. The lab's extras
// (meanings, history, word results, amendments) are TODO(api) records: off the mock dev server
// they're empty, so they're handed to the pending query here, keyed by the test's sqid.
const pending = vi.hoisted(() => ({ reports: [] as unknown[] }));

vi.mock("@/features/patient/api/pending-results", async (importOriginal) => {
  const actual = await importOriginal<typeof PendingResults>();
  return {
    ...actual,
    labReportsQuery: () => ({
      ...actual.labReportsQuery(),
      queryFn: () => Promise.resolve(pending.reports as LabReport[]),
    }),
  };
});

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

type Param = { name: string; value: string; low?: number; high?: number; unit?: string };

/** A `PatientLabTestListItem`. */
function item(
  sqid: string,
  name: string,
  fields: {
    lab?: string;
    hospital?: string;
    step?: string;
    collectedAt?: string | null;
    resultedAt?: string | null;
    values?: Param[] | null;
    rejection?: string;
    interpretation?: string;
  } = {},
) {
  const step = fields.step ?? "result_ready";
  const values = fields.values === undefined ? [] : fields.values;
  return {
    sqid,
    test_info: { sqid: `t-${sqid}`, name, category: null },
    facility_info: {
      name: fields.lab ?? "ABC Hospital Laboratory",
      email: null,
      sqid: `lab-${fields.lab ?? "abc"}`,
      type: "laboratory",
    },
    ordered_at: hoursAgo(200),
    ordered_by: "Dr. Adaeze Okafor",
    visit_info: { hospital: fields.hospital ?? "ABC Hospital", date: "2026-12-10T09:00:00Z" },
    current_step: step,
    steps: [
      { step: "ordered", at: hoursAgo(200) },
      { step: "received_by_lab", at: null },
      { step: "sample_collected", at: fields.collectedAt ?? null },
      { step: "result_ready", at: fields.resultedAt ?? null },
    ],
    rejection_reason: fields.rejection ?? null,
    result_info:
      values === null
        ? null
        : {
            parameters_info: values.map((value) => ({
              name: value.name,
              unit: value.unit ?? "g/dL",
              value: value.value,
              ref_low: value.low ?? null,
              ref_high: value.high ?? null,
              ref_text: "",
            })),
            interpretation: fields.interpretation ?? null,
            clinical_correlation: null,
            comments: null,
          },
  };
}

function serve(...items: ReturnType<typeof item>[]) {
  server.use(
    http.get(api("/api/lab/test-order-items/mine"), () =>
      HttpResponse.json({ count: items.length, next: null, previous: null, results: items }),
    ),
  );
}

const report = (itemId: string, fields: Partial<LabReport> = {}): LabReport => ({
  item: itemId,
  specimen: "Blood",
  method: null,
  about: null,
  values: [],
  qualitative: null,
  amendment: null,
  ...fields,
});

const fbc = item("fbc", "Full Blood Count", {
  collectedAt: hoursAgo(30),
  resultedAt: hoursAgo(26),
  values: [
    { name: "Haemoglobin", value: "12.8", low: 13, high: 17 },
    { name: "MCV", value: "88", low: 80, high: 100 },
  ],
  interpretation: "Mild anaemia; otherwise normal.",
});
const fbcExtras = report("fbc", {
  values: [
    {
      name: "Haemoglobin",
      value: "12.8",
      unit: "g/dL",
      flag: "low",
      low: "13.0",
      high: "17.0",
      about: "Haemoglobin helps carry oxygen around your body.",
      history: [
        { at: "2025-03-10T10:00:00Z", value: 10.2 },
        { at: "2025-11-10T10:00:00Z", value: 11.4 },
      ],
    },
  ],
});
const lipids = item("lipids", "Lipid Profile", {
  step: "sample_collected",
  collectedAt: new Date().toISOString(),
  values: null,
});
const lipidExtras = report("lipids", {
  specimen: "Blood (fasting)",
  about: "Total cholesterol, LDL, HDL and triglycerides.",
});
const malaria = item("malaria", "Malaria Parasite Test", {
  lab: "LUTH Laboratory",
  hospital: "LUTH",
  collectedAt: "2026-11-10T10:00:00Z",
  resultedAt: "2026-11-10T12:00:00Z",
});
const malariaExtras = report("malaria", {
  method: "Rapid diagnostic test",
  qualitative: {
    result: "Negative",
    finding: "Not detected",
    normal: true,
    explanation: "No malaria parasites were found in your blood sample.",
  },
});
const urinalysis = item("urine", "Urinalysis", {
  lab: "LUTH Laboratory",
  hospital: "LUTH",
  collectedAt: "2026-09-01T10:00:00Z",
  resultedAt: "2026-09-01T14:00:00Z",
  values: [{ name: "Protein", value: "Negative", unit: "" }],
});
const urinalysisExtras = report("urine", {
  amendment: {
    at: "2026-09-03T10:00:00Z",
    summary: "The lab updated one value after a re-check.",
    changes: [{ name: "Protein", from: "Trace", to: "Negative" }],
    reason: "Sample re-tested",
    by: "Dr. Ife Okoro, LUTH",
  },
});

beforeEach(() => {
  pending.reports = [];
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

describe("Test results", () => {
  it("says there are none yet", async () => {
    serve();
    renderWithRouter(<TestResultsPage />);
    expect(await screen.findByText("No test results yet")).toBeInTheDocument();
    expect(
      screen.getByText("Your lab test results will appear here once they’re available."),
    ).toBeInTheDocument();
  });

  it("lists tests by day with what came back, and filters by laboratory", async () => {
    serve(fbc, lipids, malaria, urinalysis);
    pending.reports = [lipidExtras, malariaExtras, urinalysisExtras];
    const { user } = renderWithRouter(<TestResultsPage />);
    const today = await screen.findByRole("list", { name: "Tests on Today" });
    const lipidRow = within(today).getByRole("link", { name: /Lipid Profile/ });
    expect(lipidRow).toHaveTextContent(/ABC Hospital · Collected \d+:\d+ [AP]M/);
    expect(lipidRow).toHaveTextContent("Processing");

    const fbcRow = screen.getByRole("link", { name: /Full Blood Count/ });
    expect(fbcRow).toHaveTextContent("2 tests · ABC Hospital · Dr. Okafor");
    expect(fbcRow).toHaveTextContent("New");
    expect(fbcRow).toHaveAttribute("href", "/patient/health/results/fbc");
    expect(screen.getByRole("link", { name: /Malaria Parasite Test/ })).toHaveTextContent(
      "Negative · LUTH",
    );
    expect(screen.getByRole("link", { name: /Urinalysis/ })).toHaveTextContent(
      "LUTH · Amended 3 Sep",
    );

    await user.click(screen.getByRole("button", { name: "LUTH Laboratory" }));
    expect(screen.queryByRole("link", { name: /Full Blood Count/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Urinalysis/ })).toBeInTheDocument();
  });

  it("shows a test with an accepted result as ready, whatever its step says", async () => {
    serve(
      item("hbsag", "Hepatitis B Screening", {
        step: "sample_collected",
        collectedAt: "2026-11-01T10:00:00Z",
        values: [{ name: "HBsAg", value: "Non-reactive", unit: "" }],
      }),
    );
    renderWithRouter(<TestResultsPage />);
    const row = await screen.findByRole("link", { name: /Hepatitis B Screening/ });
    expect(row).toHaveTextContent("Non-reactive");
    expect(row).not.toHaveTextContent("Processing");
  });
});

describe("A lab test", () => {
  it("lists a panel's values against their ranges, with the lab's note", async () => {
    serve(fbc);
    renderWithRouter(<LabTestDetails resultId="fbc" />);
    const results = await screen.findByRole("list", { name: "Results" });
    const haemoglobin = within(results).getByRole("link", { name: /Haemoglobin/ });
    expect(haemoglobin).toHaveTextContent("12.8 g/dL · Normal 13–17");
    expect(haemoglobin).toHaveTextContent("Low");
    expect(haemoglobin).toHaveAttribute("href", "/patient/health/results/fbc/haemoglobin");
    expect(screen.getByText("Mild anaemia; otherwise normal.")).toBeInTheDocument();
    expect(screen.getByText("Dr. Adaeze Okafor")).toBeInTheDocument();
    expect(screen.getByText("ABC Hospital · 10 Dec 2026")).toBeInTheDocument();
  });

  it("shows how far along a processing test is", async () => {
    serve(lipids);
    pending.reports = [lipidExtras];
    renderWithRouter(<LabTestDetails resultId="lipids" />);
    expect(await screen.findByText("Processing")).toBeInTheDocument();
    const current = screen.getByRole("listitem", { current: "step" });
    expect(current).toHaveTextContent("Results ready");
    expect(current).toHaveTextContent("Usually ready within 24 hours");
    expect(screen.getByRole("region", { name: "Test details" })).toHaveTextContent(
      "Total cholesterol",
    );
    expect(screen.getByText("Blood (fasting)")).toBeInTheDocument();
  });

  it("counts a step passed without a time as done", async () => {
    serve(
      item("x", "Lipid Profile", {
        step: "received_by_lab",
        collectedAt: hoursAgo(2),
        values: null,
      }),
    );
    renderWithRouter(<LabTestDetails resultId="x" />);
    const current = await screen.findByRole("listitem", { current: "step" });
    expect(current).toHaveTextContent("Results ready");
  });

  it("says when the lab couldn't do a test, and why", async () => {
    serve(
      item("vitd", "Vitamin D", {
        step: "not_done",
        values: null,
        rejection: "The sample was damaged.",
      }),
    );
    renderWithRouter(<LabTestDetails resultId="vitd" />);
    expect(await screen.findByText("Not done")).toBeInTheDocument();
    expect(screen.getByText("The lab couldn’t do this test")).toBeInTheDocument();
    expect(screen.getByText("The sample was damaged.")).toBeInTheDocument();
    expect(screen.queryByRole("listitem", { current: "step" })).not.toBeInTheDocument();
  });

  it("explains a corrected result", async () => {
    serve(urinalysis);
    pending.reports = [urinalysisExtras];
    renderWithRouter(<LabTestDetails resultId="urine" />);
    expect(await screen.findByText("Corrected on 3 Sep")).toBeInTheDocument();
    const changed = screen.getByRole("region", { name: "What changed" });
    expect(changed).toHaveTextContent("Protein");
    expect(changed).toHaveTextContent("was Trace");
    expect(changed).toHaveTextContent("now Negative");
    expect(changed).toHaveTextContent("Reason: sample re-tested · Dr. Ife Okoro, LUTH");
    expect(screen.getByRole("button", { name: /View original version/ })).toBeInTheDocument();
  });

  it("shows a word result and how it was found", async () => {
    serve(malaria);
    pending.reports = [malariaExtras];
    renderWithRouter(<LabTestDetails resultId="malaria" />);
    const result = await screen.findByRole("region", { name: "Result" });
    expect(result).toHaveTextContent("Negative");
    expect(result).toHaveTextContent("Not detected");
    expect(screen.getByText("Rapid diagnostic test")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Report it/ })).toBeInTheDocument();
  });

  it("says when a test isn't on record", async () => {
    serve();
    renderWithRouter(<LabTestDetails resultId="nope" />);
    expect(await screen.findByText("Test not found")).toBeInTheDocument();
  });
});

describe("A test result", () => {
  it("shows the value against its range, and its trend", async () => {
    serve(fbc);
    pending.reports = [fbcExtras];
    renderWithRouter(<ResultValueDetails resultId="fbc" valueId="haemoglobin" />);
    expect(await screen.findByText("Slightly below normal")).toBeInTheDocument();
    expect(screen.getByText("Normal 13.0 – 17.0")).toBeInTheDocument();
    expect(
      screen.getByText("Haemoglobin helps carry oxygen around your body."),
    ).toBeInTheDocument();
    const trend = screen.getByRole("region", { name: "Your trend" });
    expect(within(trend).getByRole("tab", { name: "All Time" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(within(trend).getAllByRole("row")).toHaveLength(4);
    expect(screen.getByText("ABC Hospital Laboratory")).toBeInTheDocument();
  });
});
