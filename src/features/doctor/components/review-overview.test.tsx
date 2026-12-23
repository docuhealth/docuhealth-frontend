import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DoctorOverview } from "@/features/doctor/components/doctor-overview";
import { LabResults } from "@/features/doctor/components/lab-results";
import { ResultReview } from "@/features/doctor/components/result-review";
import { pickOption, renderWithRouter } from "@/test/render";

// Bisi Adewale (HIN 4200000000002) has a fasting glucose the lab admin has approved, and a chest
// X-ray report waiting. The doctor's lab list calls her Ngozi Eze (the queue mock's name for the
// HIN), and also has a malaria test the lab admin hasn't checked and a urinalysis they sent back.
// The tests go in order: the first approves the glucose.

describe("Doctor overview", () => {
  it("shows who's waiting, the period's totals and the months' admissions", async () => {
    renderWithRouter(<DoctorOverview firstName="Raphael" bannerUrl={null} />);
    const stats = await screen.findByRole("region", { name: "Overview" });
    expect(await within(stats).findByText("77")).toBeInTheDocument();
    expect(within(stats).getByText("Waiting patients")).toBeInTheDocument();
    expect(within(stats).getByText("40%")).toBeInTheDocument();
    expect(await screen.findByText("Admissions by month")).toBeInTheDocument();
    expect(screen.getByText("25 this year")).toBeInTheDocument();
  });
});

describe("Result review", () => {
  it("names the patient of a lab result waiting for review", async () => {
    renderWithRouter(<ResultReview />);
    const item = (
      await screen.findByRole("heading", { name: "Fasting Blood Glucose" }, { timeout: 10_000 })
    ).closest("li")!;
    expect(within(item).getByText(/Ngozi Eze · HIN 4200000000002/)).toBeInTheDocument();
    expect(within(item).getByText("Ready for your review")).toBeInTheDocument();
    expect(
      within(item).getByRole("button", { name: "Approve the Fasting Blood Glucose result" }),
    ).toBeInTheDocument();
  });

  it("approves a lab result from the patient's lab tests", async () => {
    const { user } = renderWithRouter(<LabResults hin="4200000000002" />);
    expect(await screen.findByText("Ready for your review")).toBeInTheDocument();
    expect(screen.getByText("146 mg/dL")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Approve the Fasting Blood Glucose result" }),
    );
    expect(
      await screen.findByText("The Fasting Blood Glucose result is approved."),
    ).toBeInTheDocument();
    expect(await screen.findAllByText("Approved")).toHaveLength(2);
  });

  it("lists what's waiting, and rejects a scan report with a reason", async () => {
    const { user } = renderWithRouter(<ResultReview />);
    // The glucose was approved above, so no lab result waits.
    // Both review lists load at once; give them time when every test file runs together.
    const slow = { timeout: 10_000 };
    expect(
      await screen.findByText("Nothing is waiting for your review.", undefined, slow),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Scan reports/ }));
    const report = (await screen.findByText("Chest X-ray, PA view", undefined, slow)).closest(
      "li",
    )!;
    expect(within(report).getByText(/Bisi Adewale · HIN 4200000000002/)).toBeInTheDocument();
    expect(within(report).getByText("Right lower lobe pneumonia")).toBeInTheDocument();

    await user.click(
      within(report).getByRole("button", { name: "Reject the Chest X-ray, PA view report" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Reject result" });
    await user.click(within(dialog).getByRole("button", { name: "Reject result" }));
    expect(await within(dialog).findByText("Say why the result is rejected")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Reason/), "Wrong side labelled");
    await user.click(within(dialog).getByRole("button", { name: "Reject result" }));
    expect(
      await screen.findByText("The Chest X-ray, PA view report is rejected and sent back."),
    ).toBeInTheDocument();
    await waitFor(
      () => expect(screen.queryByText("Chest X-ray, PA view")).not.toBeInTheDocument(),
      slow,
    );
  });

  it("lists every scan in the hospital on request, without review buttons", async () => {
    const { user } = renderWithRouter(<ResultReview />);
    await user.click(await screen.findByRole("tab", { name: /Scan reports/ }));
    const show = await screen.findByRole("combobox", { name: "Scans to show" });
    expect(show).toHaveTextContent("Waiting for you");
    await user.click(show);
    await pickOption("All scans in the hospital");

    expect(
      (await screen.findAllByText("Waiting for radiology", undefined, { timeout: 10_000 })).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/Ordered by Dr\. /).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Approve/ })).not.toBeInTheDocument();
  });

  it("shows where each of the doctor's lab results stands, offering review only once approved", async () => {
    const { user } = renderWithRouter(<ResultReview />);
    await user.click(await screen.findByRole("combobox", { name: "Lab tests to show" }));
    await pickOption("All your lab tests");

    const item = async (test: string) =>
      (await screen.findByRole("heading", { name: test }, { timeout: 10_000 })).closest("li")!;
    expect(
      within(await item("Malaria Parasite")).getByText("Awaiting lab approval"),
    ).toBeInTheDocument();
    const repeated = await item("Urinalysis");
    expect(within(repeated).getByText("Being repeated by the lab")).toBeInTheDocument();
    expect(within(repeated).getByText("Reason: The sample was too small.")).toBeInTheDocument();
    expect(within(await item("Fasting Blood Glucose")).getByText("Approved")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
  });
});
