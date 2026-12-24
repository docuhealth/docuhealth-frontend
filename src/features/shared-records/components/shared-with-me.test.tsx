import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { env } from "@/env";
import { SharedWithMe } from "@/features/shared-records/components/shared-with-me";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const page = (results: unknown[]) =>
  HttpResponse.json({ count: results.length, next: null, previous: null, results });

const received = {
  sqid: "share-1",
  patient_info: {
    hin: "5519000000117",
    firstname: "Chinonso",
    lastname: "Okafor",
    gender: "female",
    dob: "1992-06-14",
  },
  kinds: ["lab_results", "medications"],
  ends_at: "2027-01-20T10:00:00Z",
  reason: "Second opinion",
};

let reads: string[];
let accepted: string[];

beforeEach(() => {
  reads = [];
  accepted = [];
  let shares: unknown[] = [];
  server.use(
    http.get(api("/api/patients/shares/received"), () => page(shares)),
    http.post(api("/api/patients/shares/accept"), async ({ request }) => {
      const { code } = (await request.json()) as { code: string };
      accepted.push(code);
      if (code.replace(/[^a-z0-9]/gi, "").toUpperCase() !== "7K492Q") {
        return HttpResponse.json({ detail: "This access code is not valid." }, { status: 400 });
      }
      shares = [received];
      return HttpResponse.json(received);
    }),
    http.get(api("/api/records/shared/:sqid"), ({ request }) => {
      const kind = new URL(request.url).searchParams.get("kind") ?? "";
      reads.push(kind);
      if (kind === "medications") {
        return page([
          {
            sqid: "drug-1",
            record_type: "drug_record",
            created_at: "2026-12-01T10:00:00Z",
            hospital_info: { name: "ABC Hospital" },
            record: {
              name: "Amlodipine",
              strength: "5 mg",
              route: "oral",
              quantity: 1,
              unit: "tablet",
              frequency: "od",
              duration: { value: 30, rate: "days" },
            },
          },
        ]);
      }
      return page([
        {
          sqid: "lab-1",
          record_type: "lab_test_result",
          created_at: "2026-12-01T10:00:00Z",
          hospital_info: { name: "ABC Hospital" },
          record: {
            parameters_info: [
              {
                parameter_info: { name: "Haemoglobin", unit: "g/dL", ref_low: 12, ref_high: 16 },
                value: "11.2",
              },
            ],
            interpretation: "Mild anaemia",
            submitted_by_info: { firstname: "Ngozi", lastname: "Nwosu" },
          },
        },
      ]);
    }),
  );
});

/** The page with its `?share=` kept in state, as the route keeps it in the address. */
function Page() {
  const [shareId, setShareId] = useState<string | undefined>();
  return <SharedWithMe shareId={shareId} onOpen={setShareId} />;
}

describe("Shared with me", () => {
  it("says nothing is shared yet", async () => {
    renderWithRouter(<Page />);
    expect(
      (await screen.findAllByText(/No one has shared their record with you yet/)).length,
    ).toBeGreaterThan(0);
  });

  it("shows a shared scan report's pictures, and its other files by format", async () => {
    const file = (filename: string, content_type: string) => ({
      filename,
      content_type,
      url: `https://files.example/${filename}`,
    });
    server.use(
      http.get(api("/api/patients/shares/received"), () =>
        page([{ ...received, kinds: ["radiology_reports"] }]),
      ),
      http.get(api("/api/records/shared/:sqid"), () =>
        page([
          {
            sqid: "scan-1",
            record_type: "scan_result",
            created_at: "2026-12-01T10:00:00Z",
            hospital_info: { name: "ABC Hospital" },
            record: {
              findings: ["Clear lung fields"],
              attachments: [
                file("k3j9.png", "image/png"),
                file("x0q2.pdf", "application/pdf"),
                file("p7r1.mp4", "video/mp4"),
              ],
            },
          },
        ]),
      ),
    );
    renderWithRouter(<SharedWithMe shareId="share-1" onOpen={() => {}} />);
    expect(await screen.findByText("Clear lung fields")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Image 1" })).toHaveAttribute(
      "src",
      "https://files.example/k3j9.png",
    );
    expect(screen.getByRole("link", { name: "Radiology report · PDF" })).toHaveAttribute(
      "href",
      "https://files.example/x0q2.pdf",
    );
    expect(screen.getByRole("link", { name: "Radiology report · Video" })).toBeInTheDocument();
  });

  it("refuses a wrong code, then opens the record, reading a tab only when it's opened", async () => {
    const { user } = renderWithRouter(<Page />);
    await user.click(await screen.findByRole("button", { name: "Enter access code" }));
    const dialog = await screen.findByRole("dialog", { name: "Enter access code" });
    const input = within(dialog).getByLabelText("Access code");

    await user.type(input, "123");
    await user.click(within(dialog).getByRole("button", { name: "Open record" }));
    expect(
      within(dialog).getByText("Enter the 6-character code the patient gave you."),
    ).toBeInTheDocument();
    expect(accepted).toEqual([]);

    await user.clear(input);
    await user.type(input, "AAA-BBB");
    await user.click(within(dialog).getByRole("button", { name: "Open record" }));
    expect(await within(dialog).findByText("This access code is not valid.")).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, "7k4-92q");
    await user.click(within(dialog).getByRole("button", { name: "Open record" }));

    expect(await screen.findByRole("heading", { name: "Chinonso Okafor" })).toBeInTheDocument();
    expect(screen.getByText(/Second opinion · Until 20 Jan 2027 · View only/)).toBeInTheDocument();
    expect(await screen.findByText("Haemoglobin")).toBeInTheDocument();
    expect(screen.getByText("12 – 16")).toBeInTheDocument();
    expect(reads).toEqual(["lab_results"]);

    await user.click(screen.getByRole("tab", { name: "Medications" }));
    expect(await screen.findByText("Amlodipine 5 mg")).toBeInTheDocument();
    expect(screen.getByText("1 tablet · Once daily · 30 days · oral")).toBeInTheDocument();
    // Going back to a tab doesn't read (and log) it again.
    await user.click(screen.getByRole("tab", { name: "Lab results" }));
    expect(await screen.findByText("Haemoglobin")).toBeInTheDocument();
    expect(reads).toEqual(["lab_results", "medications"]);

    await user.click(screen.getByRole("button", { name: "Shared with me" }));
    await waitFor(() => expect(screen.getAllByText("Chinonso Okafor").length).toBeGreaterThan(0));
    expect(screen.getByRole("heading", { name: "Shared with me" })).toBeInTheDocument();
  });
});
