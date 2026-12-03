import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { MedicationHistory } from "@/features/clinical/components/medication-history";
import { PatientHandovers } from "@/features/clinical/components/patient-handovers";
import { ScanResults } from "@/features/doctor/components/scan-results";
import { server } from "@/mocks/node";
import { renderWithProviders } from "@/test/render";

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
        attachments: ["https://files.example/report.pdf"],
      },
    ],
  };
}

describe("the doctor's patient history tabs", () => {
  it("shows only this patient's scan reports, newest first, searched by last name", async () => {
    let search: string | null = null;
    server.use(
      http.get(api("/api/radiology/orders/items"), ({ request }) => {
        search = new URL(request.url).searchParams.get("search");
        return HttpResponse.json({
          count: 3,
          next: null,
          previous: null,
          results: [
            scanItem(YEMI, "Chest X-ray", "approved", "2026-11-30T12:00:00Z"),
            scanItem("9999999999999", "Someone else’s scan", "approved", "2026-12-01T12:00:00Z"),
            scanItem(YEMI, "Abdominal ultrasound", "pending", "2026-12-01T10:00:00Z"),
          ],
        });
      }),
    );
    renderWithProviders(<ScanResults hin={YEMI} patientName="Yemi Ojo" />);

    const cards = await screen.findAllByRole("article");
    expect(search).toBe("Ojo");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("Abdominal ultrasound");
    expect(cards[0]).toHaveTextContent("Ready for your review");
    expect(within(cards[0]!).getByRole("button", { name: /Approve/ })).toBeInTheDocument();
    expect(cards[1]).toHaveTextContent("Chest X-ray");
    expect(cards[1]).toHaveTextContent("Reviewed");
    expect(cards[1]).toHaveTextContent("Reported by Dr. Emeka Obi, Radiologist");
    expect(within(cards[1]!).getByRole("link", { name: "report.pdf" })).toHaveAttribute(
      "href",
      "https://files.example/report.pdf",
    );
    expect(screen.queryByText("Someone else’s scan")).not.toBeInTheDocument();
  });

  it("says when the patient has no scan reports", async () => {
    server.use(
      http.get(api("/api/radiology/orders/items"), () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderWithProviders(<ScanResults hin={YEMI} patientName="Yemi Ojo" />);
    expect(await screen.findByText("No scan results for this patient yet.")).toBeInTheDocument();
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

  it("shows only this patient's handovers, marked sent or received", async () => {
    renderWithProviders(<PatientHandovers hin={YEMI} myId="nobody" />);

    expect(await screen.findByRole("button", { name: /Yemi Ojo/ })).toBeInTheDocument();
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveTextContent(`HIN ${YEMI}`);
    }
    expect(screen.getAllByText("Received").length).toBeGreaterThan(0);
  });
});
