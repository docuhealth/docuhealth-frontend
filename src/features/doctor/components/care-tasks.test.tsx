import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { CareTaskHistory } from "@/features/doctor/components/care-task-history";
import { DoctorPatientActions } from "@/features/doctor/components/doctor-patient-actions";
import { server } from "@/mocks/node";
import { pickOption, renderWithRouter } from "@/test/render";

// Yemi Ojo's admission (admission-1) is active, with three tasks in the care task mock.

const admission = {
  kind: "admission" as const,
  id: "admission-1",
  hin: "5413700000000",
  patientName: "Yemi Ojo",
  status: "active",
};

describe("Care tasks", () => {
  it("sets a glucose task for a week, which joins the task list", async () => {
    const { user } = renderWithRouter(
      <>
        <DoctorPatientActions visit={admission} myId="staff-1" ownHospital="LUTH" />
        <CareTaskHistory admissionId="admission-1" />
      </>,
    );
    const history = await screen.findByRole("region", { name: "Care tasks" });
    expect(await within(history).findByText("Vital signs")).toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: "New care task" }));
    const dialog = await screen.findByRole("dialog", { name: "New care task" });
    await user.click(within(dialog).getByRole("combobox", { name: /Task/ }));
    await pickOption("Blood glucose");
    await user.click(within(dialog).getByRole("button", { name: "Set task" }));
    expect(await within(dialog).findByText("Choose a schedule")).toBeInTheDocument();
    expect(within(dialog).getByText("Choose how often")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("combobox", { name: /Schedule/ }));
    await pickOption("Fasting, early morning");
    await user.click(within(dialog).getByRole("combobox", { name: /How often/ }));
    await pickOption("Once daily");
    await user.click(within(dialog).getByRole("radio", { name: "For a set time" }));
    await user.type(within(dialog).getByLabelText(/For how long/), "7");
    await user.click(within(dialog).getByRole("button", { name: "Set task" }));
    expect(
      await screen.findByText("The blood glucose task is set for Yemi Ojo."),
    ).toBeInTheDocument();

    const row = (await within(history).findByText("Blood glucose")).closest("tr")!;
    expect(within(row).getByText("For 7 days")).toBeInTheDocument();
    expect(within(row).getByText("Once daily")).toBeInTheDocument();
  });

  it("gives several drugs in one medication task, as v1 did", async () => {
    let sent: { config?: { drugs?: unknown[] } } | null = null;
    server.use(
      http.post(
        `${env.VITE_API_URL}/api/inpatients/admissions/:sqid/tasks`,
        async ({ request }) => {
          sent = (await request.json()) as typeof sent;
          return HttpResponse.json({ sqid: "task-new" }, { status: 201 });
        },
      ),
    );
    const { user } = renderWithRouter(
      <DoctorPatientActions visit={admission} myId="staff-1" ownHospital="LUTH" />,
    );
    await user.click(await screen.findByRole("button", { name: "New care task" }));
    const dialog = await screen.findByRole("dialog", { name: "New care task" });
    await user.click(within(dialog).getByRole("combobox", { name: /Task/ }));
    await pickOption("Medication");
    await user.click(within(dialog).getByRole("combobox", { name: /How often/ }));
    await pickOption("Twice daily");

    // One drug to start; "Add more drugs" adds a second, which can be removed again.
    expect(within(dialog).queryByRole("button", { name: /Remove drug/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Add more drugs" }));
    await user.click(within(dialog).getByRole("button", { name: "Add more drugs" }));
    expect(within(dialog).getAllByRole("group", { name: /^Drug \d/ })).toHaveLength(3);
    await user.click(within(dialog).getByRole("button", { name: "Remove drug 3" }));
    const drugs = within(dialog).getAllByRole("group", { name: /^Drug \d/ });
    expect(drugs).toHaveLength(2);

    const fillDrug = async (group: HTMLElement, name: string, dose: string) => {
      await user.type(within(group).getByLabelText(/^Drug/), name);
      await user.type(within(group).getByLabelText(/^Dose/), dose);
    };
    await fillDrug(drugs[0]!, "Ceftriaxone", "1");
    await user.click(within(dialog).getByRole("button", { name: "Set task" }));
    // Each drug is checked on its own.
    expect(await within(drugs[1]!).findByText("Pick or type the drug")).toBeInTheDocument();

    await fillDrug(drugs[1]!, "Metronidazole", "500");
    await user.click(within(dialog).getByRole("button", { name: "Set task" }));
    await screen.findByText(/task is set for Yemi Ojo/);
    const body = sent as { config?: { drugs?: unknown[] } } | null;
    expect(body?.config?.drugs).toEqual([
      {
        manual_drug: { name: "Ceftriaxone", route: "Oral" },
        dosage: { quantity: 1, unit: "mg", frequency: "bd" },
      },
      {
        manual_drug: { name: "Metronidazole", route: "Oral" },
        dosage: { quantity: 500, unit: "mg", frequency: "bd" },
      },
    ]);
  });

  it("asks a vitals task for at least one reading", async () => {
    const { user } = renderWithRouter(
      <DoctorPatientActions visit={admission} myId="staff-1" ownHospital="LUTH" />,
    );
    await user.click(await screen.findByRole("button", { name: "New care task" }));
    const dialog = await screen.findByRole("dialog", { name: "New care task" });
    await user.click(within(dialog).getByRole("combobox", { name: /Task/ }));
    await pickOption("Vital signs");
    for (const name of ["Blood pressure", "Temperature", "Heart rate", "Respiratory rate"]) {
      await user.click(within(dialog).getByRole("checkbox", { name }));
    }
    await user.click(within(dialog).getByRole("button", { name: "Set task" }));
    expect(await within(dialog).findByText("Tick at least one vital sign")).toBeInTheDocument();
  });
});
