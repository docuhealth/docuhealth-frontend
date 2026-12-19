import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { BookAppointmentDialog } from "@/features/receptionist/components/book-appointment-dialog";
import { CheckInDialog } from "@/features/receptionist/components/check-in-dialog";
import { server } from "@/mocks/node";
import { pickOption, renderWithRouter } from "@/test/render";

// Adeola Williams (HIN 123-345-678-9000, src/mocks/receptionist.ts) has a follow-up due in 20
// minutes; Samuel Williams (…91) has nothing due.

const CHECK_INS = `${env.VITE_API_URL}/api/hospital-ops/check-ins`;

/** The bodies sent to `POST /check-ins`, answered with `reply` (the mock's own answer if none). */
function recordCheckIns(reply?: () => Response) {
  const sent: unknown[] = [];
  server.use(
    http.post(CHECK_INS, async ({ request }) => {
      sent.push(await request.clone().json());
      return reply?.();
    }),
  );
  return sent;
}

const created = () => HttpResponse.json({ sqid: "queue-new", appointment: null }, { status: 201 });

async function openCheckIn(hin: string, name: string) {
  const result = renderWithRouter(
    <CheckInDialog open onOpenChange={() => {}} onRegisterPatient={() => {}} />,
  );
  const dialog = await screen.findByRole("dialog", { name: "Check-in patient" });
  const field = within(dialog).getByLabelText(/Enter HIN/);
  await result.user.clear(field);
  await result.user.type(field, hin);
  await result.user.click(await within(dialog).findByRole("button", { name: `Check in ${name}` }));
  return { ...result, dialog };
}

describe("Checking a patient in", () => {
  it("checks them in from the appointment that's due, which is picked to start with", async () => {
    const sent = recordCheckIns(created);
    const { user, dialog } = await openCheckIn("1233456789000", "Adeola Williams");
    const due = await within(dialog).findByRole("radio", { name: /Follow-up/ });
    expect(due).toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Check in" }));
    expect(await screen.findByText("Adeola Williams is checked in.")).toBeInTheDocument();
    expect(sent).toEqual([{ patient: "1233456789000", appointment: "appointment-due-adeola" }]);
  });

  it("checks them in past it when they're here for something else", async () => {
    const sent = recordCheckIns(created);
    const { user, dialog } = await openCheckIn("1233456789000", "Adeola Williams");
    await user.click(await within(dialog).findByRole("radio", { name: /Here for something else/ }));
    await user.click(within(dialog).getByRole("button", { name: "Check in" }));
    expect(await screen.findByText("Adeola Williams is checked in.")).toBeInTheDocument();
    expect(sent).toEqual([{ patient: "1233456789000", skip_appointment: true }]);
  });

  it("checks in a patient with nothing due as a walk-in", async () => {
    const sent = recordCheckIns(created);
    const { user, dialog } = await openCheckIn("1233456789100", "Samuel Williams");
    expect(await within(dialog).findByText(/No appointment is due now/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Check in" }));
    expect(await screen.findByText("Samuel Williams is checked in.")).toBeInTheDocument();
    expect(sent).toEqual([{ patient: "1233456789100" }]);
  });

  it("asks which visit it is when an appointment came due meanwhile", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/hospital-ops/appointments/due/:hin`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    const message = "The patient has an appointment due. Check them in from it, or skip it.";
    recordCheckIns(() =>
      HttpResponse.json(
        {
          status: "error",
          message,
          error: {
            type: "AppointmentDueError",
            errors: {
              appointment: [message],
              due_appointments: [
                {
                  sqid: "appt-late",
                  status: "confirmed",
                  scheduled_time: new Date().toISOString(),
                  type: "follow_up",
                  staff: { sqid: "staff-1", firstname: "Sarah", lastname: "Adeyemi" },
                  patient: { hin: "1233456789100", firstname: "Samuel", lastname: "Williams" },
                },
              ],
            },
          },
        },
        { status: 400 },
      ),
    );
    const { user, dialog } = await openCheckIn("1233456789100", "Samuel Williams");
    await user.click(await within(dialog).findByRole("button", { name: "Check in" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "An appointment is due now. Choose what they came for.",
    );
    expect(within(dialog).getByRole("radio", { name: /Follow up/ })).toBeChecked();
    expect(within(dialog).getByText("With Sarah Adeyemi")).toBeInTheDocument();
  });

  it("says why the API refused, e.g. a patient already checked in", async () => {
    recordCheckIns(() =>
      HttpResponse.json(
        { patient: ["This patient already has an open check-in."] },
        { status: 400 },
      ),
    );
    const { user, dialog } = await openCheckIn("1233456789100", "Samuel Williams");
    await user.click(await within(dialog).findByRole("button", { name: "Check in" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This patient already has an open check-in.",
    );
  });
});

describe("Booking at the hospital's units", () => {
  it("books with the hospital's sqid, or a unit's with someone from that unit", async () => {
    const sent: unknown[] = [];
    server.use(
      http.post(`${env.VITE_API_URL}/api/hospital-ops/appointments/book`, async ({ request }) => {
        sent.push(await request.clone().json());
      }),
    );
    const { user } = renderWithRouter(
      <BookAppointmentDialog
        open
        onOpenChange={() => {}}
        patient={{
          id: "1233456789100",
          name: "Samuel Williams",
          hin: "1233456789100",
          phone: null,
        }}
        slot={{ date: "2099-01-05", time: "10:30" }}
      />,
    );
    const dialog = await screen.findByRole("dialog", { name: "Appointment Details" });
    await user.click(await within(dialog).findByRole("combobox", { name: "Where" }));
    await pickOption("Lab · LUTH Laboratory");
    await user.click(within(dialog).getByRole("combobox", { name: /Who they’ll see/ }));
    await pickOption("Kemi Adebola · Lab Scientist");
    await user.click(within(dialog).getByRole("button", { name: "Book Appointment" }));
    expect(await screen.findByText("Appointment booked!")).toBeInTheDocument();
    expect(sent).toEqual([
      expect.objectContaining({
        patient: "1233456789100",
        staff: "staff-lab-1",
        facility: "arm-lab",
      }),
    ]);
  });
});
