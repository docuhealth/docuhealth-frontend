import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import type { NoteKind } from "@/features/clinical/api/notes";
import { HandoverHistory } from "@/features/clinical/components/handover-history";
import { AdmissionNoteGate, NoteActions } from "@/features/clinical/components/note-actions";
import { PatientNotes } from "@/features/clinical/components/patient-notes";
import { PatientPage } from "@/features/clinical/components/patient-page";
import { server } from "@/mocks/node";
import { pickOption, renderWithRouter } from "@/test/render";

// The admitted patients are the hospital admin's mock data: Yemi Ojo (admission-1) has no
// admission note yet; Chioma Nwosu (admission-2) has one, a case note and a care plan.

function Admission({
  staff,
  visitId,
  kinds,
}: {
  staff: "doctor" | "nurse";
  visitId: string;
  kinds: NoteKind[];
}) {
  return (
    <PatientPage
      list="inpatient"
      visitId={visitId}
      actions={(visit) => <NoteActions staff={staff} visit={visit} myId="staff-1" />}
      tabs={(visit) => [
        {
          value: "tasks",
          label: "Nursing tasks",
          content: (
            <AdmissionNoteGate visit={visit}>
              <p>The task queue</p>
            </AdmissionNoteGate>
          ),
        },
        {
          value: "notes",
          label: "Notes",
          content: <PatientNotes hin={visit.patient.hin} kinds={kinds} />,
        },
      ]}
    />
  );
}

describe("Notes on an admission", () => {
  // It types a whole admission note: slow when every test file runs at once.
  it("asks the nurse for the admission note before anything else", async () => {
    const { user } = renderWithRouter(
      <Admission staff="nurse" visitId="admission-1" kinds={["admission", "vitals"]} />,
    );
    // As in v1, opening a newly admitted patient asks for the note straight away. It waits on
    // the visit and its notes, so give it time when every test file runs together.
    const slow = { timeout: 10_000 };
    const prompt = await screen.findByRole(
      "dialog",
      { name: "Add the nursing admission note" },
      slow,
    );
    expect(within(prompt).getByText(/Yemi Ojo was newly admitted/)).toBeInTheDocument();
    await user.click(within(prompt).getByRole("button", { name: "Cancel" }));

    await user.click(await screen.findByRole("tab", { name: "Nursing tasks" }));
    expect(await screen.findByText("Write the admission note first")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record vitals" })).not.toBeInTheDocument();

    await user.click(
      within(screen.getByRole("tabpanel")).getByRole("button", { name: "Write admission note" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Admission note" });
    await user.click(within(dialog).getByRole("button", { name: "Save admission note" }));
    expect(await within(dialog).findByText("Enter the systolic pressure")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter the initial nursing concern")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Systolic/), "130");
    await user.type(within(dialog).getByLabelText(/Diastolic/), "85");
    await user.type(within(dialog).getByLabelText(/Temperature/), "37.2");
    await user.type(within(dialog).getByLabelText(/Heart rate/), "88");
    await user.type(within(dialog).getByLabelText(/Respiratory rate/), "18");
    await user.type(within(dialog).getByLabelText(/Initial nursing concern/), "Chest pain at rest");
    await user.type(within(dialog).getByLabelText("Allergies (optional)"), "Penicillin\nLatex");
    await user.click(within(dialog).getByRole("radio", { name: "Walks with help" }));
    await user.click(within(dialog).getByRole("button", { name: "Save admission note" }));
    expect(
      await screen.findByText("Yemi Ojo’s admission note is saved.", undefined, slow),
    ).toBeInTheDocument();

    expect(await screen.findByText("The task queue")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record vitals" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Notes" }));
    const notes = await screen.findByRole("region", { name: "Notes" });
    await user.click(await within(notes).findByRole("button", { name: /Chest pain at rest/ }));
    expect(within(notes).getByText(/Penicillin\s+Latex/)).toBeInTheDocument();
  }, 30_000);

  it("lets the nurse write a case note, which joins the notes", async () => {
    const { user } = renderWithRouter(
      <Admission staff="nurse" visitId="admission-2" kinds={["case", "admission"]} />,
    );
    await user.click(await screen.findByRole("button", { name: /Notes/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Case note" }));
    const dialog = await screen.findByRole("dialog", { name: "New case note" });
    await user.click(within(dialog).getByRole("button", { name: "Save note" }));
    expect(await within(dialog).findByText("Enter the observation")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Observation/), "Vomited twice\nRefused lunch");
    await user.type(within(dialog).getByLabelText("Care given"), "Gave ondansetron");
    await user.click(within(dialog).getByRole("button", { name: "Save note" }));
    expect(await screen.findByText("The case note is saved.")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Notes" }));
    const notes = await screen.findByRole("region", { name: "Notes" });
    await user.click(await within(notes).findByRole("button", { name: /Vomited twice/ }));
    expect(within(notes).getByText("Gave ondansetron")).toBeInTheDocument();
  });

  it("lets the nurse write a care plan with its problems, goals and interventions", async () => {
    let sent: unknown;
    server.use(
      http.post(`${env.VITE_API_URL}/api/records/care-plans`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const { user } = renderWithRouter(
      <Admission staff="nurse" visitId="admission-2" kinds={["care-plan"]} />,
    );
    await user.click(await screen.findByRole("button", { name: /Notes/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Care plan" }));
    const dialog = await screen.findByRole("dialog", { name: "New care plan" });
    await user.click(within(dialog).getByRole("button", { name: "Save plan" }));
    expect(await within(dialog).findByText("Give the plan a name.")).toBeInTheDocument();
    expect(within(dialog).getByText("Describe the problem.")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Plan name/), "Pressure area care");
    await user.type(within(dialog).getByLabelText(/^Problem/), "Risk of pressure sores");
    await user.type(within(dialog).getByLabelText("Goals"), "Skin stays intact\nNo redness");
    await user.type(within(dialog).getByLabelText("Interventions"), "Turn every 2 hours");
    await user.click(within(dialog).getByRole("button", { name: "Add another problem" }));
    await user.type(within(dialog).getAllByLabelText(/^Problem/)[1]!, "Poor appetite");
    await user.click(within(dialog).getByRole("button", { name: "Save plan" }));
    expect(await screen.findByText("The care plan is saved.")).toBeInTheDocument();
    expect(sent).toEqual({
      patient: expect.any(String),
      admission: "admission-2",
      name: "Pressure area care",
      problems: [
        {
          description: "Risk of pressure sores",
          goals: [{ description: "Skin stays intact" }, { description: "No redness" }],
          interventions: [{ description: "Turn every 2 hours" }],
        },
        { description: "Poor appetite", goals: [], interventions: [] },
      ],
    });
  });

  it("shows a care plan's problems, goals and interventions, read only for the doctor", async () => {
    const { user } = renderWithRouter(<PatientNotes hin="5413702791337" kinds={["care-plan"]} />);
    const notes = await screen.findByRole("region", { name: "Notes" });
    await user.click(await within(notes).findByRole("button", { name: /Pressure area care/ }));
    const problem = within(notes).getByRole("article");
    expect(
      within(problem).getByRole("heading", { name: "Risk of pressure sores" }),
    ).toBeInTheDocument();
    expect(within(problem).getByText("High priority")).toBeInTheDocument();
    expect(within(problem).getByText("Skin stays intact")).toBeInTheDocument();
    expect(within(problem).getByText("Every 2 hours")).toBeInTheDocument();
    expect(within(notes).queryByRole("button", { name: "Edit plan" })).not.toBeInTheDocument();
    expect(
      within(problem).queryByRole("button", { name: /Problem actions/ }),
    ).not.toBeInTheDocument();
  });

  it("shows the doctor the nurses' records: vital signs, the drug chart and goal reviews", async () => {
    const { user } = renderWithRouter(
      <PatientNotes
        label="Nursing records"
        hin="5413702791337"
        kinds={["vitals", "drug-chart", "care-plan"]}
      />,
    );
    const records = await screen.findByRole("region", { name: "Nursing records" });
    expect(await within(records).findByRole("button", { name: /130\/86/ })).toBeInTheDocument();

    await user.click(within(records).getByRole("combobox", { name: "Nursing records" }));
    await pickOption("Drug chart");
    await user.click(await within(records).findByRole("button", { name: /Ceftriaxone · 1 g/ }));
    expect(within(records).getByText("Intravenous")).toBeInTheDocument();
    expect(within(records).getByText("Every 12 hours")).toBeInTheDocument();
    expect(within(records).getByText("5 days")).toBeInTheDocument();

    await user.click(within(records).getByRole("combobox", { name: "Nursing records" }));
    await pickOption("Care plans");
    await user.click(await within(records).findByRole("button", { name: /Pressure area care/ }));
    await user.click(
      within(records).getByRole("button", { name: "Goal actions: Skin stays intact" }),
    );
    expect(screen.queryByRole("menuitem", { name: "Evaluate" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("menuitem", { name: "Evaluations" }));
    expect(await screen.findByRole("dialog", { name: "Evaluations" })).toBeInTheDocument();
  });

  it("lets the nurse evaluate a goal, mark an intervention done and add a goal", async () => {
    const { user } = renderWithRouter(
      <PatientNotes hin="5413702791337" kinds={["care-plan"]} editCarePlans />,
    );
    const notes = await screen.findByRole("region", { name: "Notes" });
    await user.click(await within(notes).findByRole("button", { name: /Pressure area care/ }));

    await user.click(
      within(notes).getByRole("button", { name: "Goal actions: Skin stays intact" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Evaluate" }));
    let dialog = await screen.findByRole("dialog", { name: "Evaluate goal" });
    await user.click(within(dialog).getByRole("button", { name: "Save evaluation" }));
    expect(within(dialog).getByText("Choose how the goal is going.")).toBeInTheDocument();
    expect(within(dialog).getByText("Write what you found.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Improving" }));
    await user.type(within(dialog).getByLabelText(/Note/), "Less redness today");
    await user.click(within(dialog).getByRole("button", { name: "Save evaluation" }));
    expect(await screen.findByText("The goal is evaluated.")).toBeInTheDocument();
    expect(await within(notes).findByText("Improving")).toBeInTheDocument();

    await user.click(
      within(notes).getByRole("button", { name: "Goal actions: Skin stays intact" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Evaluations" }));
    dialog = await screen.findByRole("dialog", { name: "Evaluations" });
    expect(await within(dialog).findByText("Less redness today")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(
      within(notes).getByRole("button", { name: "Intervention actions: Turn every 2 hours" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Mark done" }));
    expect(await screen.findByText("The intervention is done.")).toBeInTheDocument();
    expect(await within(notes).findByText("Done")).toBeInTheDocument();

    await user.click(
      within(notes).getByRole("button", { name: "Problem actions: Risk of pressure sores" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Add goal" }));
    dialog = await screen.findByRole("dialog", { name: "Add goal" });
    await user.type(within(dialog).getByLabelText(/^Goal/), "Moves in bed without help");
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(await screen.findByText("The goal is added.")).toBeInTheDocument();
    expect(await within(notes).findByText("Moves in bed without help")).toBeInTheDocument();
  });

  it("stops the nurse changing a completed plan", async () => {
    const { user } = renderWithRouter(
      <PatientNotes hin="5413702791337" kinds={["care-plan"]} editCarePlans />,
    );
    const notes = await screen.findByRole("region", { name: "Notes" });
    await user.click(await within(notes).findByRole("button", { name: /Pressure area care/ }));
    await user.click(within(notes).getByRole("button", { name: "Edit plan" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit plan" });
    await user.click(within(dialog).getByRole("combobox", { name: /Status/ }));
    await pickOption("Completed");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("The care plan is updated.")).toBeInTheDocument();
    expect(
      await within(notes).findByText(
        "This plan has finished, so it can’t be changed or evaluated.",
      ),
    ).toBeInTheDocument();
    expect(within(notes).queryByRole("button", { name: "Edit plan" })).not.toBeInTheDocument();
    expect(
      within(notes).getByRole("button", { name: "Goal actions: Skin stays intact" }),
    ).toBeInTheDocument();
  });

  it("lets the doctor write a progress note, every part of it", async () => {
    const { user } = renderWithRouter(
      <Admission staff="doctor" visitId="admission-2" kinds={["progress"]} />,
    );
    await user.click(await screen.findByRole("button", { name: /Notes/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Progress note" }));
    const dialog = await screen.findByRole("dialog", { name: "New progress note" });
    await user.type(within(dialog).getByLabelText(/Subjective/), "Feels better");
    await user.click(within(dialog).getByRole("button", { name: "Save note" }));
    expect(await within(dialog).findByText("Enter the objective")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter the plan")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Objective/), "Chest clear");
    await user.type(within(dialog).getByLabelText(/Assessment/), "Pneumonia resolving");
    await user.type(within(dialog).getByLabelText(/Plan/), "Discharge tomorrow");
    await user.click(within(dialog).getByRole("button", { name: "Save note" }));
    expect(await screen.findByText("The progress note is saved.")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Notes" }));
    const notes = await screen.findByRole("region", { name: "Notes" });
    // With its author.
    expect(
      (await within(notes).findByText("Pneumonia resolving")).closest("button"),
    ).toHaveTextContent("Dr. Raphael Jonnas");
  });

  it("explains notes the API won't show", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/records/patients/:hin/soap-notes/shared`, () =>
        HttpResponse.json({ detail: "Server error" }, { status: 500 }),
      ),
      http.get(`${env.VITE_API_URL}/api/records/patients/:hin/care-plans`, () =>
        HttpResponse.json({ detail: "Forbidden" }, { status: 403 }),
      ),
    );
    const { user } = renderWithRouter(
      <PatientNotes hin="5413702791337" kinds={["shared", "care-plan"]} />,
    );
    expect(
      await screen.findByText("These notes aren’t available right now. Try again later."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: "Notes" }));
    await pickOption("Care plans");
    expect(await screen.findByText("You don’t have access to these records.")).toBeInTheDocument();
  });
});

describe("Handovers", () => {
  it("hands a patient over to another doctor, then lists it as sent", async () => {
    const { user } = renderWithRouter(
      <>
        <Admission staff="doctor" visitId="admission-1" kinds={["progress"]} />
        <HandoverHistory staff="doctor" myId="staff-1" />
      </>,
    );
    const history = await screen.findByRole("region", { name: "Handovers" });
    const received = (await within(history).findByText("Chioma Nwosu")).closest("button")!;
    expect(within(received).getByText("Received")).toBeInTheDocument();
    expect(within(received).getByText(/From Dr\. Sarah Adeyemi/)).toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: /Notes/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Hand over" }));
    const dialog = await screen.findByRole("dialog", { name: "Hand over" });
    await user.click(within(dialog).getByRole("button", { name: "Hand over" }));
    expect(
      await within(dialog).findByText("Choose the doctor you’re handing over to"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Enter the working diagnosis")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("combobox", { name: /Hand over to/ }));
    // The doctor handing over isn't offered.
    expect(screen.queryByRole("option", { name: "Dr. Raphael Jonnas" })).not.toBeInTheDocument();
    await pickOption("Dr. Sarah Adeyemi");
    await user.type(within(dialog).getByLabelText(/Working diagnosis/), "Acute asthma");
    await user.type(within(dialog).getByLabelText(/Current clinical status/), "Stable");
    await user.click(within(dialog).getByRole("button", { name: "Hand over" }));
    expect(
      await screen.findByText("Yemi Ojo is handed over to Dr. Sarah Adeyemi."),
    ).toBeInTheDocument();

    // The newest first: the one just sent, then the earlier one.
    await waitFor(() => expect(within(history).getAllByText("Sent")).toHaveLength(2));
    await user.click(within(history).getAllByText("Sent")[0]!.closest("button")!);
    expect(await within(history).findByText("Acute asthma")).toBeInTheDocument();
  });

  it("shows a nurse's received and sent handovers", async () => {
    const { user } = renderWithRouter(<HandoverHistory staff="nurse" myId="staff-3" />);
    const history = await screen.findByRole("region", { name: "Handovers" });
    const received = (await within(history).findByText(/From Ibrahim Sani/)).closest("button")!;
    // When it was written: 9 hours ago.
    expect(received).toHaveTextContent(/(Today|Yesterday), \d{1,2}:\d{2}/);
    await user.click(within(history).getByRole("combobox", { name: "Handovers" }));
    await pickOption("Sent");
    expect(await within(history).findByText("No handovers yet.")).toBeInTheDocument();
  });
});
