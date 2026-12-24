import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { MedicationHistory } from "@/features/clinical/components/medication-history";
import { PatientHandovers } from "@/features/clinical/components/patient-handovers";
import { LabResults } from "@/features/doctor/components/lab-results";
import { ScanResults } from "@/features/doctor/components/scan-results";
import { server } from "@/mocks/node";
import { renderWithProviders, renderWithRouter } from "@/test/render";

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const YEMI = "5413700000000";

/** A completed scan as `GET /api/radiology/orders/items` sends it. */
function scanItem(hin: string, name: string, status: string, reportedAt: string) {
  return {
    sqid: `${name}-${hin}`,
    scan_info: { name },
    order_info: {
      patient_info: { hin, firstname: "Yemi", lastname: "Ojo" },
      ordered_by_info: { firstname: "Raphael", lastname: "Jonnas", role: "doctor" },
      created_at: "2026-11-30T09:00:00Z",
    },
    results: [
      {
        sqid: `${name}-report`,
        clinical_indication: "Persistent cough",
        findings: ["No acute abnormality."],
        impression: ["Normal study."],
        recommendation: [],
        extra_comment: null,
        reporter_name: "Dr. Emeka Obi",
        reporter_specialty: "Radiologist",
        reported_at: reportedAt,
        status,
        created_at: reportedAt,
        attachments: [
          {
            filename: "k3j9x0q2.pdf",
            content_type: "application/pdf",
            url: "https://files.example/k3j9x0q2.pdf",
          },
        ],
      },
    ],
  };
}

describe("the doctor's patient history tabs", () => {
  it("shows the patient's completed scan reports, asked for by HIN, newest first", async () => {
    let params: URLSearchParams | null = null;
    server.use(
      http.get(api("/api/radiology/orders/items"), ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({
          count: 2,
          next: null,
          previous: null,
          results: [
            scanItem(YEMI, "Chest X-ray", "approved", "2026-11-30T12:00:00Z"),
            scanItem(YEMI, "Abdominal ultrasound", "pending", "2026-12-01T10:00:00Z"),
          ],
        });
      }),
    );
    renderWithProviders(<ScanResults hin={YEMI} />);

    const cards = await screen.findAllByRole("article");
    expect(params!.get("patient")).toBe(YEMI);
    // A report waiting for the doctor is on a scan still in progress.
    expect(params!.get("status")).toBe("completed,in_progress");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("Abdominal ultrasound");
    expect(cards[0]).toHaveTextContent("Ready for your review");
    expect(within(cards[0]!).getByRole("button", { name: /Approve/ })).toBeInTheDocument();
    expect(cards[1]).toHaveTextContent("Chest X-ray");
    expect(cards[1]).toHaveTextContent("Approved");
    expect(cards[1]).toHaveTextContent("Reported by Dr. Emeka Obi, Radiologist");
    // The file's own name is random, so the scan's names it.
    expect(within(cards[1]!).getByRole("link", { name: "Chest X-ray · PDF" })).toHaveAttribute(
      "href",
      "https://files.example/k3j9x0q2.pdf",
    );
  });

  it("shows the approved report when a second upload is still pending", async () => {
    // As on staging: the scan is completed, yet its other report can't be reviewed any more.
    const scan = scanItem(YEMI, "Chest X-ray", "approved", "2026-12-22T07:47:03Z");
    scan.results.push({
      ...scan.results[0]!,
      sqid: "duplicate",
      status: "pending",
      created_at: "2026-12-22T07:48:23Z",
    });
    server.use(
      http.get(api("/api/radiology/orders/items"), () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [scan] }),
      ),
    );
    renderWithProviders(<ScanResults hin={YEMI} />);
    expect(await screen.findByRole("article")).toHaveTextContent("Approved");
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
  });

  it("says when the patient has no scan reports", async () => {
    server.use(
      http.get(api("/api/radiology/orders/items"), () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderWithProviders(<ScanResults hin={YEMI} />);
    expect(await screen.findByText("No scan results for this patient yet.")).toBeInTheDocument();
  });

  it("sends a result to Results when this list hides its values", async () => {
    server.use(
      http.get(api("/api/lab/patients/:hin/test-orders"), () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              sqid: "order-1",
              created_at: "2026-12-01T10:00:00+01:00",
              ordered_by_info: { firstname: "Raphael", lastname: "Jonnas", role: "doctor" },
              items_info: [
                {
                  sqid: "item-1",
                  status: "result_accepted_by_lab_admin",
                  test_info: { name: "Full Blood Count" },
                  result_info: null,
                },
              ],
            },
          ],
        }),
      ),
    );
    renderWithRouter(<LabResults hin={YEMI} />);
    const link = await screen.findByRole("link", { name: /Review in Results/ });
    expect(link).toHaveAttribute("href", "/hospital/doctor/results");
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
  });

  it("lists the patient's medicines from their activity feed, each in full", async () => {
    renderWithProviders(<MedicationHistory hin={YEMI} />);

    const cards = await screen.findAllByRole("article");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("Dr. Raphael Jonnas");
    expect(await within(cards[0]!).findByText("Amlodipine 10 mg")).toBeInTheDocument();
    expect(within(cards[0]!).getByText("Once daily")).toBeInTheDocument();
    expect(await within(cards[1]!).findByText("Paracetamol 1 g")).toBeInTheDocument();
  });

  it("keeps only drug records and orders from the activity feed", async () => {
    server.use(
      http.get(api("/api/records/patients/:hin/events"), () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              sqid: "vitals-event",
              created_at: "2026-12-01T10:00:00Z",
              staff_info: null,
              record: { type: "VitalSigns" },
            },
          ],
        }),
      ),
    );
    renderWithProviders(<MedicationHistory hin={YEMI} />);
    expect(
      await screen.findByText("No medicines on record for this patient yet."),
    ).toBeInTheDocument();
  });

  it("shows only this patient's handovers, asked for by HIN, marked sent or received", async () => {
    renderWithProviders(<PatientHandovers hin={YEMI} myId="nobody" />);

    expect(await screen.findByRole("button", { name: /Yemi Ojo/ })).toBeInTheDocument();
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveTextContent(`HIN ${YEMI}`);
    }
    expect(screen.getAllByText("Received").length).toBeGreaterThan(0);
  });
});
