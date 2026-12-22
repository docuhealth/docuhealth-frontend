import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormDialog } from "@/components/dashboard/form-dialog";
import type { AppointmentDetail } from "@/features/receptionist/api/schemas";
import { ConfirmAppointmentForm } from "@/features/receptionist/components/confirm-appointment-form";
import { pickOption, renderWithProviders } from "@/test/render";

// A patient can book from the app with anyone at the hospital, a receptionist too. Only staff who
// see patients are on the "Who they'll see" list, so that booking starts with nobody chosen.
const appointment = (staffId: string | null, bookedWith: string): AppointmentDetail => ({
  id: "appt-1",
  at: "2026-12-22T08:00:00Z",
  patient: {
    id: "4609139927145",
    name: "Favour Adebayo",
    hin: "4609139927145",
    phone: "+2349160437834",
    email: null,
  },
  reason: "Appointment",
  status: "upcoming",
  bookedWith,
  staffId,
  awaitingConfirmation: true,
  note: null,
  cancellationReason: null,
  rescheduleReason: null,
});

function renderForm(detail: AppointmentDetail) {
  return renderWithProviders(
    <FormDialog open onOpenChange={() => {}}>
      <ConfirmAppointmentForm appointment={detail} onBack={() => {}} onConfirmed={() => {}} />
    </FormDialog>,
  );
}

describe("Confirm appointment", () => {
  it("asks who they'll see when they booked with someone who doesn't see patients", async () => {
    const { user } = renderForm(appointment("y4vRDgE", "Heritech Riochh"));
    const dialog = await screen.findByRole("dialog", { name: "Confirm appointment" });
    expect(
      await within(dialog).findByText(
        "They booked with Heritech Riochh, who doesn’t see patients. Choose who they’ll see.",
      ),
    ).toBeInTheDocument();
    const staff = within(dialog).getByRole("combobox", { name: /Who they’ll see/ });
    expect(staff).not.toHaveTextContent("y4vRDgE");
    expect(staff).toHaveTextContent("Choose a staff member");

    // Nothing chosen: it can't be confirmed with the receptionist.
    await user.click(within(dialog).getByRole("button", { name: "Confirm appointment" }));
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();

    await user.click(staff);
    await pickOption("Dr. Grace Effiong · Doctor");
    expect(staff).toHaveTextContent("Dr. Grace Effiong · Doctor");
  });
});
