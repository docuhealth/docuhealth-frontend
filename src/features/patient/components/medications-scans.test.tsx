import { fireEvent, screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import type { MedicationDetail, ScanReport } from "@/features/patient/api/pending";
import { MedicationsPage } from "@/features/patient/components/medications-page";
import { ScanDetails } from "@/features/patient/components/scan-details";
import { ScanResultsPage } from "@/features/patient/components/scan-results-page";
import { ScanViewer } from "@/features/patient/components/scan-viewer";
import { server } from "@/mocks/node";
import { patientScanListHandler } from "@/mocks/patient-results";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// The demo patient (src/mocks/patient.ts): one current medicine (Amlodipine 10 mg) and six past;
// scans (src/mocks/patient-results.ts) "8-0" (an echocardiogram today, awaiting its report) and
// "7-0" (a chest X-ray reported 4 days ago), among others. The pending details and scan records
// (images, type) are empty off the mock dev server, so the tests that need them set them here.

const pending = vi.hoisted(() => ({
  medications: [] as MedicationDetail[],
  reports: [] as ScanReport[],
}));

vi.mock(import("@/features/patient/api/pending"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    medicationDetailsQuery: () => ({
      ...original.medicationDetailsQuery(),
      queryFn: () => Promise.resolve(pending.medications),
    }),
    scanReportsQuery: () => ({
      ...original.scanReportsQuery(),
      queryFn: () => Promise.resolve(pending.reports),
    }),
  };
});

vi.mock(import("@/lib/export-element"), async (importOriginal) => ({
  ...(await importOriginal()),
  downloadElementAsPdf: vi.fn(() => Promise.resolve()),
}));

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const amlodipine: MedicationDetail = {
  drugId: "drug-1",
  dispensedBy: "Pharm. Ngozi Eze",
  refills: "None",
  paymentStatus: "paid",
  instructions: "Take one tablet every morning.",
};

const chestXray: ScanReport = {
  scanId: "7-0",
  stage: "ready",
  scannedAt: hoursAgo(24 * 5),
  capturedAt: hoursAgo(24 * 5),
  bodyPart: "Chest",
  type: "X-ray",
  reportedBy: "Dr. Tunde Bello, Radiologist",
  reportedAt: hoursAgo(24 * 4),
  impression: "No acute cardiopulmonary abnormality.",
  findings: "The lungs are clear bilaterally.",
};

const echo: ScanReport = {
  scanId: "8-0",
  stage: "reviewing",
  scannedAt: hoursAgo(1),
  capturedAt: hoursAgo(0.5),
  bodyPart: "Heart",
  type: "Echocardiogram",
  reportedBy: null,
  reportedAt: null,
  impression: null,
  findings: null,
};

beforeEach(() => {
  server.use(patientScanListHandler);
  pending.medications = [];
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

describe("Medications", () => {
  it("lists current medicines, with who prescribed them and where", async () => {
    const { user } = renderWithRouter(<MedicationsPage />);
    const list = await screen.findByRole("list", { name: "Medications" });
    expect(within(list).getByText("Amlodipine 10 mg")).toBeInTheDocument();
    expect(within(list).getByText("Tablet · Oral · Once daily")).toBeInTheDocument();
    expect(within(list).getByText("Active")).toBeInTheDocument();
    expect(within(list).getByText("Dr. Adaeze Okafor")).toBeInTheDocument();
    expect(within(list).getByText("ABC Hospital")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Current (1)" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await user.click(screen.getByRole("tab", { name: "Past (6)" }));
    const past = within(screen.getByRole("list", { name: "Medications" }));
    expect(past.getAllByRole("listitem")).toHaveLength(6);
    // A drug a nurse charted has no "Prescribed by".
    const cipro = past.getByText("Ciprofloxacin 500 mg").closest("li")!;
    expect(within(cipro).queryByText("Prescribed by")).toBeNull();
    expect(within(cipro).getByText("LUTH")).toBeInTheDocument();
  });

  it("filters by name and by hospital", async () => {
    const { user } = renderWithRouter(<MedicationsPage />);
    await screen.findByRole("list", { name: "Medications" });
    await user.type(screen.getByRole("searchbox", { name: "Search medications" }), "artem");
    // The two courses of Artemether, both past.
    expect(await screen.findByRole("tab", { name: "Past (2)" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Current (0)" })).toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox", { name: "Search medications" }));
    await user.click(screen.getByRole("combobox", { name: "Hospital" }));
    await user.click(await screen.findByRole("option", { name: "LUTH" }));
    expect(await screen.findByRole("tab", { name: "Past (2)" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Past/ }));
    expect(screen.getByText("Ciprofloxacin 500 mg")).toBeInTheDocument();
    expect(screen.queryByText("Ferrous sulphate 200 mg")).toBeNull();
  });

  it("shows the dispensing info and the prescription, its PDF coming soon", async () => {
    pending.medications = [amlodipine];
    const { user } = renderWithRouter(<MedicationsPage />);
    expect(await screen.findByText("Dr. Adaeze Okafor")).toBeInTheDocument();
    expect(screen.getByText("ABC Hospital")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Dispensing info" }));
    let dialog = await screen.findByRole("dialog", { name: "Dispensing info" });
    expect(dialog).toHaveTextContent("Amlodipine 10 mg was given to you at the pharmacy.");
    expect(within(dialog).getByText("ABC Hospital Pharmacy")).toBeInTheDocument();
    expect(within(dialog).getByText("90 of 90 tablets")).toBeInTheDocument();
    expect(within(dialog).getByText("Paid")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Prescription" }));
    dialog = await screen.findByRole("dialog", { name: "Prescription" });
    expect(dialog).toHaveTextContent("Your prescription from ABC Hospital.");
    expect(within(dialog).getByText("Take one tablet every morning.")).toBeInTheDocument();
    expect(within(dialog).getByText(/^90 days · ends /)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Download PDF" }));
    expect(await screen.findByText("Downloading is coming soon.")).toBeInTheDocument();
  });

  it("says when there are none", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/pharmacy/patients/drug-records`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderWithRouter(<MedicationsPage />);
    expect(await screen.findByText("No medications yet")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });
});

describe("Scan results", () => {
  it("lists scans by day with where each report is", async () => {
    renderWithRouter(<ScanResultsPage />);
    const today = await screen.findByRole("region", { name: "Today" });
    const echoRow = within(today).getByRole("link", { name: /Echocardiogram/ });
    expect(echoRow).toHaveTextContent("Awaiting report");
    expect(echoRow).toHaveAttribute("href", "/patient/health/scans/8-0");
    const chest = screen.getByRole("link", { name: /Chest X-ray/ });
    expect(chest).toHaveTextContent("New");
    expect(chest).toHaveTextContent("2 images");
    expect(screen.getAllByRole("link", { name: /Report only/ })).toHaveLength(1);
  });

  it("counts a scan's images and filters by radiology unit", async () => {
    pending.reports = [chestXray, echo];
    const { user } = renderWithRouter(<ScanResultsPage />);
    const chest = await screen.findByRole("link", { name: /Chest X-ray/ });
    expect(chest).toHaveTextContent("2 images");

    await user.click(screen.getByRole("button", { name: "ABC Hospital Radiology" }));
    expect(
      screen.queryByRole("link", { name: /Echocardiogram.*Awaiting/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Chest X-ray/ })).toBeInTheDocument();
  });

  it("says when there are none", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/radiology/orders/items/mine`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderWithRouter(<ScanResultsPage />);
    expect(await screen.findByText("No scan results yet!")).toBeInTheDocument();
  });
});

describe("Scan details", () => {
  it("shows a ready report's images, impression, full report and recommendation", async () => {
    pending.reports = [chestXray];
    const { user } = renderWithRouter(<ScanDetails scanId="7-0" />);
    expect(await screen.findByRole("heading", { name: "Chest X-ray (PA view)" })).toBeVisible();
    const images = screen.getByRole("region", { name: "Images (2)" });
    expect(within(images).getByRole("link", { name: "Open image 2" })).toHaveAttribute(
      "href",
      "/patient/health/scans/7-0/viewer?image=2",
    );
    // What isn't a picture is a file to open, named after the scan.
    const files = screen.getByRole("region", { name: "Files" });
    expect(
      within(files)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Chest X-ray (PA view) · PDF", "Chest X-ray (PA view) · DICOM"]);
    // The report's text comes as lists; each line shows.
    expect(screen.getByText(/^No acute cardiopulmonary abnormality/)).toBeInTheDocument();
    expect(screen.getByText("No follow-up imaging needed.")).toBeInTheDocument();
    expect(screen.getByText("Dr. Tunde Bello, Radiologist")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Read full report" }));
    expect(screen.getByRole("button", { name: "Show less" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("says when a scan wasn't done, and why", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/radiology/orders/items/mine`, () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              sqid: "mri",
              scan_info: { sqid: "s-mri", name: "MRI brain" },
              facility_info: {
                name: "LUTH Radiology",
                email: null,
                sqid: "rad",
                type: "radiology",
              },
              ordered_at: hoursAgo(5),
              current_step: "not_done",
              steps: [{ step: "ordered", at: hoursAgo(5) }],
              rejection_reason: "The scanner is under repair.",
              result_info: null,
            },
          ],
        }),
      ),
    );
    renderWithRouter(<ScanDetails scanId="mri" />);
    expect(await screen.findByText("This scan wasn’t done")).toBeInTheDocument();
    expect(screen.getByText("The scanner is under repair.")).toBeInTheDocument();
    expect(screen.getByText("Not done")).toBeInTheDocument();
  });

  it("shows how far along a scan awaiting its report is", async () => {
    pending.reports = [echo];
    renderWithRouter(<ScanDetails scanId="8-0" />);
    const progress = await screen.findByRole("region", { name: "Progress" });
    expect(within(progress).getByText("Report ready").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(within(progress).getByText("Usually 2–3 working days")).toBeInTheDocument();
    expect(screen.getByText("Awaiting report")).toBeInTheDocument();
  });
});

describe("Scan viewer", () => {
  it("zooms the image and moves between images with the arrow keys", async () => {
    pending.reports = [chestXray];
    const onImage = vi.fn();
    const { user } = renderWithRouter(<ScanViewer scanId="7-0" image={1} onImage={onImage} />);
    expect(await screen.findByText("Image 1 of 2")).toBeInTheDocument();
    expect(screen.getByAltText("X-ray image")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("125%")).toBeInTheDocument();
    expect(screen.getByTestId("scan-image")).toHaveStyle({ transform: "scale(1.25)" });

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onImage).toHaveBeenCalledWith(2);
    await user.click(screen.getByRole("button", { name: /Image 2/ }));
    expect(onImage).toHaveBeenLastCalledWith(2);
  });

  it("has nothing to show before the report is ready", async () => {
    renderWithRouter(<ScanViewer scanId="8-0" image={1} onImage={() => {}} />);
    expect(await screen.findByText("No images to show")).toBeInTheDocument();
  });
});
