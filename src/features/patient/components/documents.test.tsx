import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import type * as PendingDocuments from "@/features/patient/api/pending-documents";
import type { PatientDocument } from "@/features/patient/api/pending-documents";
import { DocumentView } from "@/features/patient/components/document-view";
import { DocumentsPage } from "@/features/patient/components/documents-page";
import { useAuthStore } from "@/stores/auth-store";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

// The facilities' documents are a TODO(api) record: off the mock dev server the list is empty, so
// they're handed to the pending query here. The patient's uploads are the real API's.
const pending = vi.hoisted(() => ({ documents: [] as unknown[] }));
let uploads: unknown[] = [];

vi.mock("@/features/patient/api/pending-documents", async (importOriginal) => {
  const actual = await importOriginal<typeof PendingDocuments>();
  return {
    ...actual,
    documentsQuery: () => ({
      ...actual.documentsQuery(),
      queryFn: () => Promise.resolve(pending.documents as PatientDocument[]),
    }),
  };
});

const api = (path: string) => `${env.VITE_API_URL}${path}`;

// Earlier today whatever time the tests run (a fixed 9:12 AM is in the future before then).
const now = new Date();
const midnight = new Date(now);
midnight.setHours(0, 0, 0, 0);
const today = new Date((midnight.getTime() + now.getTime()) / 2);
const daysAgo = (days: number) => new Date(today.getTime() - days * 24 * 60 * 60_000).toISOString();

const fbc: PatientDocument = {
  id: "doc-fbc",
  title: "Full Blood Count",
  kind: "result",
  subtype: "Haematology",
  facility: "ABC Hospital",
  facilityArea: "Ikeja",
  department: "Laboratory",
  orderedBy: "Dr. Adaeze Okafor",
  addedAt: today.toISOString(),
  collectedAt: today.toISOString(),
  verifiedBy: "Lab Scientist B. Adeyemi",
  verifiedAt: today.toISOString(),
  sizeBytes: null,
  values: [
    { name: "Haemoglobin", value: "12.8", unit: "g/dL", flag: "low", low: "13.0", high: "17.0" },
    { name: "MCV", value: "88", unit: "fL", flag: "normal", low: "80", high: "100" },
  ],
  summary: null,
  url: null,
  contentType: null,
  uploadedBy: null,
};
const amlodipine: PatientDocument = {
  ...fbc,
  id: "doc-amlodipine",
  title: "Amlodipine 10 mg",
  kind: "prescription",
  subtype: null,
  addedAt: daysAgo(5),
  collectedAt: null,
  verifiedBy: null,
  verifiedAt: null,
  values: [],
  summary: "Take one tablet every morning.",
};
/** An upload, as `GET /api/patients/documents/mine` sends it. */
const card = {
  sqid: "doc-card",
  title: "Insurance card",
  url: "https://files.example.com/card.pdf",
  content_type: "application/pdf",
  size: 1_200_000,
  uploaded_by_name: "Chinonso Okafor",
  uploaded_by_you: true,
  created_at: daysAgo(60),
};

beforeEach(() => {
  pending.documents = [];
  uploads = [];
  server.use(
    http.get(api("/api/patients/documents/mine"), () =>
      HttpResponse.json({ count: uploads.length, next: null, previous: null, results: uploads }),
    ),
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

describe("Documents", () => {
  it("says there are none yet and offers an upload", async () => {
    renderWithRouter(<DocumentsPage />);
    expect(await screen.findByText("No documents yet")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Results, prescriptions and reports from your facilities will appear here. You can also upload your own.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload a document" })).toBeInTheDocument();
  });

  it("lists recent and earlier documents, filters by kind and says when a search finds none", async () => {
    pending.documents = [fbc, amlodipine];
    uploads = [card];
    const { user } = renderWithRouter(<DocumentsPage />);
    const recent = await screen.findByRole("list", { name: "Recent documents" });
    const rows = within(recent).getAllByRole("link");
    expect(rows[0]).toHaveTextContent("Full Blood Count");
    expect(rows[0]).toHaveTextContent("Lab result · ABC Hospital");
    expect(rows[0]).toHaveTextContent("Today");
    expect(rows[0]).toHaveTextContent("New");
    expect(rows[0]).toHaveAttribute("href", "/patient/health/documents/doc-fbc");
    expect(rows[1]).toHaveTextContent("Prescription · Dr. Adaeze Okafor");
    const earlier = screen.getByRole("list", { name: "Earlier documents" });
    expect(within(earlier).getByText("Uploaded by you · 1.2 MB")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Uploaded" }));
    expect(screen.queryByText("Full Blood Count")).not.toBeInTheDocument();
    expect(screen.getByText("Insurance card")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All" }));
    await user.type(screen.getByRole("searchbox", { name: "Search documents" }), "MRI");
    expect(screen.getByText("No results for “MRI”")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Check the spelling or try another word. We search the name, type and facility of every document.",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByText("Full Blood Count")).toBeInTheDocument();
  });

  it("turns away a file that's too big, then uploads one titled by its name", async () => {
    pending.documents = [fbc];
    const { user } = renderWithRouter(<DocumentsPage />);
    await user.click(await screen.findByRole("button", { name: "Upload a document" }));
    const dialog = await screen.findByRole("dialog", { name: "Upload a document" });
    expect(within(dialog).getByRole("button", { name: /Take a photo/ })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Take a photo")).toHaveAttribute("capture", "environment");
    expect(within(dialog).getByLabelText("Choose from photos")).toHaveAttribute(
      "accept",
      "image/jpeg,image/png,image/webp,image/heic",
    );

    const input = within(dialog).getByLabelText("Choose a file");
    const big = new File([new Uint8Array(11 * 1024 * 1024)], "scan.pdf", {
      type: "application/pdf",
    });
    await user.upload(input, big);
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "That file is over 10 MB. Choose a smaller one.",
    );

    // The raw multipart body (jsdom's File can't be parsed back by Node's `formData()`).
    let sent = "";
    server.use(
      http.post(api("/api/patients/documents"), async ({ request }) => {
        sent = await request.text();
        return HttpResponse.json({ ...card, sqid: "doc-new", title: "Lab card" }, { status: 201 });
      }),
    );
    await user.upload(input, new File(["%PDF"], "Lab card.pdf", { type: "application/pdf" }));
    expect(
      await screen.findByText("Lab card.pdf was added to your documents."),
    ).toBeInTheDocument();
    expect(sent).toMatch(/name="title"\r\n\r\nLab card\r\n/);
    expect(sent).toMatch(/name="file"; filename="Lab card.pdf"/);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the upload dialog when asked to", async () => {
    pending.documents = [fbc];
    renderWithRouter(<DocumentsPage upload />);
    expect(await screen.findByRole("dialog", { name: "Upload a document" })).toBeInTheDocument();
  });
});

describe("A document", () => {
  it("shows a lab result's page, its details and the out-of-range note", async () => {
    pending.documents = [fbc];
    renderWithRouter(<DocumentView documentId="doc-fbc" />);
    const paper = await screen.findByRole("article", { name: "Full Blood Count" });
    expect(within(paper).getByText("ABC Hospital · Laboratory")).toBeInTheDocument();
    expect(within(paper).getByText("Verified")).toBeInTheDocument();
    const haemoglobin = within(paper).getByRole("row", { name: /Haemoglobin/ });
    expect(haemoglobin).toHaveTextContent("12.8 g/dL");
    expect(haemoglobin).toHaveTextContent("13.0–17.0");
    expect(haemoglobin).toHaveTextContent("Low");
    expect(within(paper).getByText(/Verified by Lab Scientist B. Adeyemi/)).toBeInTheDocument();
    expect(within(paper).getByText("Page 1 of 1")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Download PDF" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Share" })).toHaveAttribute("href", "/patient/sharing");
    expect(screen.getByText("Lab result · Haematology")).toBeInTheDocument();
    expect(screen.getByText("ABC Hospital, Ikeja")).toBeInTheDocument();
    expect(screen.getByText("1 result is outside the normal range")).toBeInTheDocument();
  });

  it("prints the page", async () => {
    pending.documents = [fbc];
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    const { user } = renderWithRouter(<DocumentView documentId="doc-fbc" />);
    await user.click(await screen.findByRole("button", { name: "Print" }));
    expect(print).toHaveBeenCalled();
    print.mockRestore();
  });

  it("shows what a prescription says, without a range note", async () => {
    pending.documents = [amlodipine];
    renderWithRouter(<DocumentView documentId="doc-amlodipine" />);
    expect(await screen.findByText("Take one tablet every morning.")).toBeInTheDocument();
    expect(screen.getByText("Prescribed by Dr. Adaeze Okafor")).toBeInTheDocument();
    expect(screen.queryByText(/outside the normal range/)).not.toBeInTheDocument();
  });

  it("opens an uploaded file, and deletes it once the patient confirms", async () => {
    uploads = [card];
    let deleted = false;
    server.use(
      http.delete(api("/api/patients/documents/doc-card"), () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderWithRouter(<DocumentView documentId="doc-card" />);
    expect(await screen.findByRole("link", { name: "Download" })).toHaveAttribute(
      "href",
      "https://files.example.com/card.pdf",
    );
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = await screen.findByRole("dialog", { name: "Delete document" });
    expect(deleted).toBe(false);
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Insurance card was deleted.")).toBeInTheDocument();
    expect(deleted).toBe(true);
  });

  it("says when a document isn't there", async () => {
    renderWithRouter(<DocumentView documentId="nope" />);
    expect(await screen.findByText("Document not found")).toBeInTheDocument();
  });
});
