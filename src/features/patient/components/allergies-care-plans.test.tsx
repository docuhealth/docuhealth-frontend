import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { env } from "@/env";
import { AllergiesPage } from "@/features/patient/components/allergies-page";
import { AllergyDetails } from "@/features/patient/components/allergy-details";
import { CarePlanDetails } from "@/features/patient/components/care-plan-details";
import { CarePlansPage } from "@/features/patient/components/care-plans-page";
import { ConditionDetails } from "@/features/patient/components/condition-details";
import { ConditionsPage } from "@/features/patient/components/conditions-page";
import { server } from "@/mocks/node";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// The demo records (src/mocks/patient-health-records.ts): Peanuts (severe) and Penicillin
// (moderate) confirmed, Latex added by the patient and unverified, Shellfish ruled out;
// Hypertension (active), Asthma (the patient's, unverified), Malaria (resolved); a running blood
// pressure plan and a completed malaria one.

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const empty = () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] });

beforeEach(() => {
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      role: "patient",
      hin: "1234567890123",
    },
  });
});

describe("Allergies", () => {
  it("says none are recorded", async () => {
    server.use(http.get(api("/api/patients/allergies/mine"), empty));
    renderWithRouter(<AllergiesPage />);
    expect(await screen.findByText("No allergies recorded")).toBeInTheDocument();
  });

  it("lists active allergies, the most severe first, and keeps ruled-out ones apart", async () => {
    renderWithRouter(<AllergiesPage />);
    const list = await screen.findByRole("list", { name: "3 active allergies" });
    const rows = within(list).getAllByRole("link");
    expect(rows[0]).toHaveTextContent("Peanuts");
    expect(rows[0]).toHaveTextContent("Food · swelling, trouble breathing");
    expect(rows[0]).toHaveTextContent("Severe");
    expect(rows[0]).not.toHaveTextContent("Unverified");
    expect(rows[1]).toHaveAttribute("href", "/patient/health/allergies/allergy-penicillin");
    expect(rows[2]).toHaveTextContent("Latex");
    expect(rows[2]).toHaveTextContent("Added by you");
    expect(rows[2]).toHaveTextContent("Unverified");
    const ruledOut = screen.getByRole("list", { name: "Ruled out by your doctor" });
    expect(ruledOut).toHaveTextContent("Shellfish");
  });

  it("shows the details and notes", async () => {
    renderWithRouter(<AllergyDetails allergyId="allergy-penicillin" />);
    expect(await screen.findByText("Medicine allergy")).toBeInTheDocument();
    expect(screen.getByText("Hives (urticaria)")).toBeInTheDocument();
    expect(screen.getByText("Lagos University Teaching Hospital")).toBeInTheDocument();
    expect(screen.getByText(/Rash appeared 2 days after/)).toBeInTheDocument();
  });
});

describe("Conditions", () => {
  it("lists active conditions, then past ones", async () => {
    const { user } = renderWithRouter(<ConditionsPage />);
    const list = await screen.findByRole("list", { name: "Conditions" });
    expect(within(list).getByRole("link", { name: /Hypertension/ })).toHaveAttribute(
      "href",
      "/patient/health/conditions/condition-hypertension",
    );
    expect(within(list).getByRole("link", { name: /Asthma/ })).toHaveTextContent("Unverified");
    await user.click(screen.getByRole("tab", { name: "Past (1)" }));
    expect(await screen.findByRole("link", { name: /Malaria/ })).toHaveTextContent("Resolved");
  });

  it("shows one condition's details", async () => {
    renderWithRouter(<ConditionDetails conditionId="condition-malaria" />);
    expect(await screen.findByRole("heading", { name: "Malaria" })).toBeInTheDocument();
    expect(screen.getAllByText("Resolved").length).toBeGreaterThan(0);
    expect(screen.getByText("Ended")).toBeInTheDocument();
    expect(screen.getByText("Lagos University Teaching Hospital")).toBeInTheDocument();
  });
});

describe("Care plans", () => {
  it("says there are none yet", async () => {
    server.use(http.get(api("/api/records/care-plans/mine"), empty));
    renderWithRouter(<CarePlansPage />);
    expect(await screen.findByText("No care plans yet")).toBeInTheDocument();
  });

  it("splits running plans from ended ones", async () => {
    const { user } = renderWithRouter(<CarePlansPage />);
    expect(await screen.findByText("Blood pressure plan")).toBeInTheDocument();
    expect(screen.getByText(/^ABC Hospital · Started/)).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Ended (1)" }));
    expect(await screen.findByText("Malaria recovery")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
  });

  it("shows each problem with its goals and care", async () => {
    renderWithRouter(<CarePlanDetails planId="plan-bp" />);
    const problem = await screen.findByRole("region", { name: "High blood pressure" });
    expect(within(problem).getByText("Bring blood pressure down")).toBeInTheDocument();
    expect(within(problem).getByText(/Under 130\/80 mmHg · within 3 months/)).toBeInTheDocument();
    expect(within(problem).getByText("Improving")).toBeInTheDocument();
    expect(within(problem).getByText("Take amlodipine 5 mg")).toBeInTheDocument();
    expect(within(problem).getByText("Once daily")).toBeInTheDocument();
  });
});
