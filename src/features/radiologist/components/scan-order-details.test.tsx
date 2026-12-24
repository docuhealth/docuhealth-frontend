import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { ScanOrderDetails } from "@/features/radiologist/components/scan-order-details";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

// The mock's orders by stage: pending 1–20, in progress 21–24, completed 25–56, rejected 57–59.

function progressSteps() {
  const progress = screen.getByRole("region", { name: "Progress" });
  return within(progress)
    .getAllByRole("listitem")
    .map((step) => step.textContent);
}

describe("ScanOrderDetails", () => {
  it("asks the radiologist to accept or reject a pending order", async () => {
    renderWithRouter(<ScanOrderDetails orderId="scan-order-3" />);

    expect(await screen.findByRole("heading", { name: "Emeka Uche" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reject request" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Accept request" })).toBeInTheDocument();
    expect(screen.getAllByText("Not scheduled yet")).not.toHaveLength(0);
    expect(progressSteps()).toEqual([
      expect.stringContaining("Request received, Done"),
      expect.stringContaining("Waiting for you to accept, Current step"),
      expect.stringContaining("Imaging done, Not yet"),
      expect.stringContaining("Result uploaded, Not yet"),
    ]);
  });

  it("lets the radiologist upload the result of a scan in progress", async () => {
    renderWithRouter(<ScanOrderDetails orderId="scan-order-22" />);

    expect(await screen.findByRole("button", { name: "Upload test result" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change the imaging time" })).toBeInTheDocument();
    expect(progressSteps()[2]).toContain("Imaging in progress, Current step");
  });

  it("says why the doctor sent a report back, and takes a new one", async () => {
    const url = `${env.VITE_API_URL}/api/radiology/orders/items/scan-order-26`;
    const item = (await (await fetch(url)).json()) as { results: object[] };
    server.use(
      http.get(url, () =>
        HttpResponse.json({
          ...item,
          status: "image_collected",
          results: [{ ...item.results[0], status: "rejected", rejection_reason: "Wrong side." }],
        }),
      ),
    );
    renderWithRouter(<ScanOrderDetails orderId="scan-order-26" />);

    expect(
      await screen.findByRole("region", { name: "The doctor sent the report back" }),
    ).toHaveTextContent("Wrong side.");
    expect(screen.getByRole("button", { name: "Upload test result" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Impression" })).not.toBeInTheDocument();
  });

  it("shows a completed order's report and files", async () => {
    renderWithRouter(<ScanOrderDetails orderId="scan-order-27" />);

    expect(await screen.findByRole("region", { name: "Impression" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Progress" })).not.toBeInTheDocument();
    const files = within(screen.getByRole("list", { name: "Images and documents" }));
    // Named after the scan: the files' own names are random.
    for (const format of ["Image", "PDF", "DICOM"]) {
      expect(files.getByText(`Mammogram · ${format}`, { selector: "p" })).toBeInTheDocument();
    }
    // A browser opens a file kept elsewhere instead of saving it: not over this page.
    const download = files.getByRole("link", { name: "Download Mammogram · PDF" });
    expect(download).toHaveAttribute("download");
    expect(download).toHaveAttribute("target", "_blank");
    expect(screen.getByText("Dr. Emeka Obi", { selector: "dd" })).toBeInTheDocument();
  });

  it("explains why an order was rejected", async () => {
    renderWithRouter(<ScanOrderDetails orderId="scan-order-57" />);

    const reason = await screen.findByRole("region", { name: "Reason for rejection" });
    expect(reason).toHaveTextContent("doesn’t match the clinical question");
    expect(progressSteps()[1]).toContain("Request rejected, Rejected");
    expect(screen.getByRole("button", { name: "Re-upload result" })).toBeInTheDocument();
  });
});
