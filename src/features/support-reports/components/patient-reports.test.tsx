import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PatientReports } from "@/features/support-reports/components/patient-reports";
import { renderWithRouter } from "@/test/render";

describe("Patient reports", () => {
  it("takes a new report into review, then resolves it with an answer for the patient", async () => {
    const { user } = renderWithRouter(<PatientReports description="Reports." />);
    const row = await screen.findByRole("button", {
      name: /Chest X-ray, PA view isn’t mine.*Bisi Adewale/,
    });
    expect(screen.getByRole("tab", { name: /New/ })).toHaveTextContent("1");
    await user.click(row);
    expect(await screen.findByText("Their guardian, Tunde Adewale")).toBeInTheDocument();
    expect(screen.getByText("I have never had a chest X-ray at this hospital.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Start review" }));
    expect(
      await screen.findByText("RP-20498113 is in review. We’ve told the patient."),
    ).toBeInTheDocument();
    expect(await screen.findByText("No new reports.")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /In review/ }));
    await user.click(await screen.findByRole("button", { name: /Chest X-ray, PA view/ }));
    await user.click(await screen.findByRole("button", { name: "Resolve" }));
    const dialog = await screen.findByRole("dialog", { name: "Resolve report" });
    await user.click(within(dialog).getByRole("button", { name: "Resolve" }));
    expect(await within(dialog).findByText("Tell the patient what you found")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Your answer/), "Removed: it was another Bisi.");
    await user.click(within(dialog).getByRole("button", { name: "Resolve" }));
    expect(
      await screen.findByText("RP-20498113 is resolved. We’ve sent the patient your answer."),
    ).toBeInTheDocument();
  });
});
