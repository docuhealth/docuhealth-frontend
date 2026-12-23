import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { NurseOverview } from "@/features/nurse/components/nurse-overview";
import { NursingEncounters } from "@/features/nurse/components/nursing-encounters";
import { renderWithRouter } from "@/test/render";
import { server } from "@/mocks/node";

// The mock's queue: Adaeze Nwankwo waiting, Musa Bello claimed by me (Heritech Riel, staff-3),
// Grace Udo claimed by a colleague, Femi Ade with a doctor, Ruth Etim closed.

const me = { id: "staff-3", name: "Heritech Riel" };

/** The table row for `name` (found even while a dialog hides the page from assistive tech). */
async function rowOf(name: string) {
  const table = await screen.findByRole("table", { hidden: true });
  return (await within(table).findByText(name)).closest("tr")!;
}

/** Fill in a full set of vitals in the open dialog. */
async function typeVitals(user: UserEvent, dialog: HTMLElement) {
  await user.type(within(dialog).getByLabelText(/Systolic/), "120");
  await user.type(within(dialog).getByLabelText(/Diastolic/), "80");
  await user.type(within(dialog).getByLabelText(/Temperature/), "36.8");
  await user.type(within(dialog).getByLabelText(/Heart rate/), "72");
  await user.type(within(dialog).getByLabelText(/Respiratory rate/), "16");
}

describe("NursingEncounters", () => {
  it("shows who has each waiting check-in, and claims a free one", async () => {
    const { user } = renderWithRouter(<NursingEncounters me={me} />);
    expect(within(await rowOf("Musa Bello")).getByText("Claimed by you")).toBeInTheDocument();
    const grace = await rowOf("Grace Udo");
    expect(within(grace).getByText("With Chidi Okafor")).toBeInTheDocument();
    expect(within(grace).queryByRole("button")).not.toBeInTheDocument();

    await user.click(within(await rowOf("Adaeze Nwankwo")).getByRole("button", { name: /Claim/ }));
    expect(
      await screen.findByText("Adaeze Nwankwo’s assessment claimed successfully."),
    ).toBeInTheDocument();
    expect(
      await within(await rowOf("Adaeze Nwankwo")).findByRole("button", { name: /Assess/ }),
    ).toBeInTheDocument();
  });

  it("assesses a patient and sends them to the doctor", async () => {
    const { user } = renderWithRouter(<NursingEncounters me={me} />);
    await user.click(within(await rowOf("Musa Bello")).getByRole("button", { name: /Assess/ }));
    const dialog = await screen.findByRole("dialog", { name: "Nursing assessment" });

    await user.click(within(dialog).getByRole("button", { name: "Send to doctor" }));
    expect(await within(dialog).findByText("Enter the systolic pressure")).toBeInTheDocument();
    expect(within(dialog).getByText("Choose how urgent it is")).toBeInTheDocument();

    await typeVitals(user, dialog);
    await user.click(within(dialog).getByRole("radio", { name: "Urgent" }));
    await user.type(within(dialog).getByLabelText("Notes (optional)"), "Fever since Monday");
    // The notes go with the vitals too, where the doctor reads them.
    let sent: unknown;
    server.events.on("request:start", ({ request }) => {
      if (request.url.includes("/nursing-assessment"))
        void request
          .clone()
          .json()
          .then((body) => (sent = body));
    });
    await user.click(within(dialog).getByRole("button", { name: "Send to doctor" }));
    expect(await screen.findByText("Musa Bello is sent to the doctor.")).toBeInTheDocument();
    server.events.removeAllListeners();
    expect(sent).toMatchObject({
      notes: "Fever since Monday",
      vital_signs: { notes: "Fever since Monday" },
    });

    await user.click(screen.getByRole("tab", { name: /Sent to doctor/ }));
    const row = await rowOf("Musa Bello");
    expect(within(row).getByText("Urgent")).toBeInTheDocument();
    expect(within(row).getByText("Waiting for a doctor")).toBeInTheDocument();
  });

  it("records and closes, then reopens with what was recorded, to change and send on", async () => {
    const { user } = renderWithRouter(<NursingEncounters me={me} />);
    await user.click(within(await rowOf("Adaeze Nwankwo")).getByRole("button", { name: /Assess/ }));
    let dialog = await screen.findByRole("dialog", { name: "Nursing assessment" });
    // A first assessment starts blank.
    expect(await within(dialog).findByLabelText(/Systolic/)).toHaveValue("");
    expect(within(dialog).queryByText(/This is what was recorded/)).not.toBeInTheDocument();
    await typeVitals(user, dialog);
    await user.click(within(dialog).getByRole("radio", { name: "Urgent" }));
    await user.type(within(dialog).getByLabelText("Notes (optional)"), "Dizzy");
    await user.click(within(dialog).getByRole("button", { name: "Record and close" }));
    await screen.findByText("Adaeze Nwankwo’s assessment is recorded and the visit closed.");

    await user.click(screen.getByRole("tab", { name: /Closed/ }));
    await user.click(within(await rowOf("Adaeze Nwankwo")).getByRole("button", { name: /Reopen/ }));
    dialog = await screen.findByRole("dialog", { name: "Nursing assessment" });
    expect(await within(dialog).findByText(/This is what was recorded/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Systolic/)).toHaveValue("120");
    expect(within(dialog).getByLabelText(/Temperature/)).toHaveValue("36.8");
    expect(within(dialog).getByLabelText(/Height/)).toHaveValue("");
    expect(within(dialog).getByRole("radio", { name: "Urgent" })).toBeChecked();
    expect(within(dialog).getByLabelText("Notes (optional)")).toHaveValue("Dizzy");

    // Closed without saving, it's in Pending and opens with the same.
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await user.click(within(await rowOf("Adaeze Nwankwo")).getByRole("button", { name: /Assess/ }));
    dialog = await screen.findByRole("dialog", { name: "Nursing assessment" });
    const systolic = await within(dialog).findByLabelText(/Systolic/);
    expect(systolic).toHaveValue("120");
    await user.clear(systolic);
    await user.type(systolic, "130");
    await user.click(within(dialog).getByRole("button", { name: "Send to doctor" }));
    expect(await screen.findByText("Adaeze Nwankwo is sent to the doctor.")).toBeInTheDocument();
  });

  it("still opens the form when the earlier assessment can’t be read, and says so", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/records/check-ins/:sqid/records`, () =>
        HttpResponse.json({ detail: "Not allowed." }, { status: 403 }),
      ),
    );
    const { user } = renderWithRouter(<NursingEncounters me={me} />);
    await user.click(await screen.findByRole("tab", { name: /Closed/ }));
    await user.click(within(await rowOf("Ruth Etim")).getByRole("button", { name: /Reopen/ }));
    const dialog = await screen.findByRole("dialog", { name: "Nursing assessment" });
    expect(await within(dialog).findByText(/couldn’t check for an earlier/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Systolic/)).toHaveValue("");
  });
});

describe("NurseOverview", () => {
  it("takes the vitals a doctor asked for", async () => {
    const { user } = renderWithRouter(<NurseOverview firstName="Heritech" />);
    const requests = await screen.findByRole("list", { name: "Vitals requests" });
    expect(within(requests).getByText(/Asked by Dr\. Raphael Jonnas/)).toBeInTheDocument();
    await user.click(within(requests).getByRole("button", { name: "Take Femi Ade’s vitals" }));
    const dialog = await screen.findByRole("dialog", { name: "Take vitals" });
    expect(within(dialog).getByText("Recheck BP before the next dose.")).toBeInTheDocument();

    await typeVitals(user, dialog);
    await user.type(within(dialog).getByLabelText(/Height/), "180");
    await user.type(within(dialog).getByLabelText(/Weight/), "81");
    expect(within(dialog).getByText("BMI: 25")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Send vitals" }));
    expect(
      await screen.findByText("Femi Ade’s vitals are sent to the doctor."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("No vitals requests waiting.")).toBeInTheDocument(),
    );
  });

  it("lists the care tasks waiting, whatever their kind, each opening the Tasks page", async () => {
    renderWithRouter(<NurseOverview firstName="Heritech" />);
    const tasks = await screen.findByRole("list", { name: "Care tasks" });
    const rows = within(tasks).getAllByRole("link");
    expect(new Set(rows.map((row) => row.textContent?.split(" · ")[0])).size).toBeGreaterThan(1);
    for (const row of rows) expect(row).toHaveAttribute("href", "/hospital/nurse/tasks");
    expect(within(tasks).getAllByText(/Overdue|Due|Upcoming/).length).toBeGreaterThan(0);
  });

  it("lists admitted patients, flagging those without an admission note", async () => {
    renderWithRouter(<NurseOverview firstName="Heritech" />);
    const admitted = await screen.findByRole("list", { name: "Admitted patients" });
    const yemi = within(admitted).getByRole("link", { name: "Yemi Ojo" });
    expect(yemi).toHaveAttribute("href", "/hospital/nurse/patients/admission-1?list=inpatient");
    expect(within(admitted).getByText("Needs admission note")).toBeInTheDocument();
  });
});
