import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { env } from "@/env";
import { HealthRecordsPanel } from "@/features/clinical/components/health-records-panel";
import { server } from "@/mocks/node";
import { pickOption, renderWithRouter } from "@/test/render";

// The staff see the demo patient's own health records (src/mocks/patient-health-records.ts).

const HIN = "5413702791337";
const admission = { kind: "admission", id: "admission-2" } as const;

describe("The health record during a visit", () => {
  it("lists each kind with who recorded it and whether a doctor confirmed it", async () => {
    renderWithRouter(<HealthRecordsPanel hin={HIN} visit={admission} staff="nurse" />);
    const allergies = await screen.findByRole("region", { name: "Allergies" });
    const peanuts = (await within(allergies).findByText("Peanuts")).closest("li")!;
    expect(peanuts).toHaveTextContent("Food · Swelling, trouble breathing · Severe");
    expect(within(peanuts).getByText("Confirmed")).toBeInTheDocument();
    const genotype = screen.getByRole("region", { name: "Genotype" });
    expect(await within(genotype).findByText("AA")).toBeInTheDocument();
    expect(within(genotype).getByText("Unconfirmed")).toBeInTheDocument();
  });

  it("lets the nurse add an allergy, sent with the admission, waiting for a doctor", async () => {
    let sent: unknown;
    server.use(
      http.post(`${env.VITE_API_URL}/api/patients/:hin/allergies`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const { user } = renderWithRouter(
      <HealthRecordsPanel hin={HIN} visit={admission} staff="nurse" />,
    );
    const allergies = await screen.findByRole("region", { name: "Allergies" });
    await user.click(within(allergies).getByRole("button", { name: "Add allergy" }));
    const dialog = await screen.findByRole("dialog", { name: "Add allergy" });
    expect(within(dialog).getByText(/A doctor will confirm it/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(within(dialog).getByText("Enter the allergen.")).toBeInTheDocument();
    expect(within(dialog).getByText("Enter the kind.")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/Allergen/), "Sulfa drugs");
    await user.click(within(dialog).getByRole("combobox", { name: /Kind/ }));
    await pickOption("Medication");
    await user.type(within(dialog).getByLabelText(/Reaction/), "Hives");
    await user.click(within(dialog).getByRole("button", { name: "Add" }));
    expect(await screen.findByText("The allergy is added.")).toBeInTheDocument();
    expect(sent).toEqual({
      admission: "admission-2",
      allergen: "Sulfa drugs",
      category: "medication",
      reaction: "Hives",
      onset_date: null,
      notes: "",
    });
  });

  it("lets the nurse correct an unconfirmed entry but not a confirmed one", async () => {
    const { user } = renderWithRouter(
      <HealthRecordsPanel hin={HIN} visit={admission} staff="nurse" />,
    );
    const allergies = await screen.findByRole("region", { name: "Allergies" });
    await within(allergies).findByText("Peanuts");
    expect(
      within(allergies).queryByRole("button", { name: "Actions: Peanuts" }),
    ).not.toBeInTheDocument();

    const genotype = screen.getByRole("region", { name: "Genotype" });
    await user.click(await within(genotype).findByRole("button", { name: "Actions: AA" }));
    expect(screen.queryByRole("menuitem", { name: "Confirm" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("menuitem", { name: "Correct" }));
    const dialog = await screen.findByRole("dialog", { name: "Correct genotype" });
    expect(within(dialog).getByLabelText(/Tested at/)).toHaveValue("Haemoglobin electrophoresis");
    await user.click(within(dialog).getByRole("combobox", { name: /Genotype/ }));
    await pickOption("AS");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("The record is corrected.")).toBeInTheDocument();
    expect(await within(genotype).findByText("AS")).toBeInTheDocument();
  });

  it("lets the doctor confirm or rule out an entry, and mark an allergy likely", async () => {
    const { user } = renderWithRouter(
      <HealthRecordsPanel hin={HIN} visit={{ kind: "check_in", id: "checkin-1" }} staff="doctor" />,
    );
    const blood = await screen.findByRole("region", { name: "Blood group" });
    const menus = await within(blood).findAllByRole("button", { name: "Actions: O+" });
    await user.click(menus[1]!);
    expect(screen.queryByRole("menuitem", { name: "Mark as likely" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("menuitem", { name: "Rule out" }));
    expect(await screen.findByText("The blood group is ruled out.")).toBeInTheDocument();
    expect(await within(blood).findByText("Ruled out")).toBeInTheDocument();

    const allergies = screen.getByRole("region", { name: "Allergies" });
    await user.click(within(allergies).getByRole("button", { name: "Actions: Peanuts" }));
    expect(await screen.findByRole("menuitem", { name: "Mark as likely" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Correct" })).toBeInTheDocument();
  });

  it("lets the doctor diagnose a condition on the list, or a new one", async () => {
    const sent: unknown[] = [];
    server.use(
      http.post(`${env.VITE_API_URL}/api/records/encounter-diagnoses`, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const visit = { kind: "check_in", id: "checkin-1" } as const;
    const { user } = renderWithRouter(
      <HealthRecordsPanel hin={HIN} visit={visit} staff="doctor" />,
    );
    const conditions = await screen.findByRole("region", { name: "Conditions" });
    await user.click(await within(conditions).findByRole("button", { name: "Actions: Asthma" }));
    await user.click(await screen.findByRole("menuitem", { name: "Diagnose" }));
    let dialog = await screen.findByRole("dialog", { name: "Diagnose Asthma" });
    expect(within(dialog).queryByLabelText(/^Diagnosis/)).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Notes/), "Wheeze on exertion");
    await user.click(within(dialog).getByRole("button", { name: "Save diagnosis" }));
    expect(await screen.findByText("The diagnosis is saved.")).toBeInTheDocument();

    await user.click(within(conditions).getByRole("button", { name: "Diagnose" }));
    dialog = await screen.findByRole("dialog", { name: "Diagnose" });
    await user.click(within(dialog).getByRole("button", { name: "Save diagnosis" }));
    expect(within(dialog).getByText("Enter the diagnosis.")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/^Diagnosis/), "Malaria");
    await user.click(within(dialog).getByRole("button", { name: "Save diagnosis" }));
    await screen.findByText("The diagnosis is saved.");

    expect(sent).toEqual([
      {
        check_in: "checkin-1",
        condition: expect.any(String),
        name: "Asthma",
        severity: "mild",
        body_site: "",
        notes: "Wheeze on exertion",
      },
      { check_in: "checkin-1", name: "Malaria", body_site: "", notes: "" },
    ]);
  });

  it("doesn't offer the nurse a diagnosis", async () => {
    renderWithRouter(<HealthRecordsPanel hin={HIN} visit={admission} staff="nurse" />);
    const conditions = await screen.findByRole("region", { name: "Conditions" });
    await within(conditions).findByText("Asthma");
    expect(within(conditions).queryByRole("button", { name: "Diagnose" })).not.toBeInTheDocument();
  });

  it("says why when the records can't be read outside an open visit", async () => {
    server.use(
      http.get(`${env.VITE_API_URL}/api/patients/:hin/:kind`, () =>
        HttpResponse.json({ check_in: ["No consultation in progress."] }, { status: 400 }),
      ),
    );
    renderWithRouter(
      <HealthRecordsPanel hin={HIN} visit={{ kind: "check_in", id: "checkin-1" }} staff="doctor" />,
    );
    await waitFor(() =>
      expect(screen.getAllByText("No consultation in progress.")).toHaveLength(4),
    );
  });
});
