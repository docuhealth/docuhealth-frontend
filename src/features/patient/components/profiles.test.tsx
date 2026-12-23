import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as PendingProfiles from "@/features/patient/api/pending-profiles";
import { GrowthPage } from "@/features/patient/components/growth-page";
import { MedicationsPage } from "@/features/patient/components/medications-page";
import { PatientShell } from "@/features/patient/components/patient-shell";
import { ProfileHome } from "@/features/patient/components/profile-home";
import { VisitsPage } from "@/features/patient/components/visits-page";
import { env } from "@/env";
import { server } from "@/mocks/node";
import { resetFamilyMocks } from "@/mocks/patient-family";
import { useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// The demo family (src/mocks/patient-family.ts, patient-profiles.ts): Damilola Adeyemi (6) is a
// dependant whose four visit summaries the real endpoint serves by his HIN; Grace Adeyemi's grant
// is replaced here by an accepted one. Grace's next appointment is TODO(api) pending data, so it's
// handed to the pending query.

const navigate = vi.fn();
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNavigate: () => navigate,
}));

vi.mock("@/features/patient/api/pending-profiles", async (importOriginal) => {
  const actual = await importOriginal<typeof PendingProfiles>();
  return {
    ...actual,
    profileExtrasQuery: (hin: string) => ({
      ...actual.profileExtrasQuery(hin),
      queryFn: () =>
        Promise.resolve({
          ...actual.NO_PROFILE_EXTRAS,
          nextAppointment: {
            at: "2027-01-11T09:30:00Z",
            clinician: "Dr. Musa Ibrahim",
            department: "Cardiology",
            facility: "LUTH",
            status: "confirmed",
          },
          headCircumference: {
            unit: "cm",
            percentile: 50,
            points: [
              { ageMonths: 6, value: 44.5 },
              { ageMonths: 72, value: 50.2 },
            ],
            typical: { low: 48.5, high: 52 },
          },
        }),
    }),
  };
});

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const page = (results: unknown[]) =>
  HttpResponse.json({ count: results.length, next: null, previous: null, results });

const me = {
  hin: "1234567890123",
  firstname: "Chinonso",
  lastname: "Okafor",
  gender: "male",
  dob: "1988-04-12",
};
const grace = {
  hin: "55190221",
  firstname: "Grace",
  lastname: "Adeyemi",
  gender: "female",
  dob: "1962-09-03",
};
const heldGrant = (powers: string[], overrides: object = {}) => ({
  sqid: "grant-grace",
  patient_info: grace,
  proxy_info: me,
  granted_by_info: grace,
  relationship: "Child",
  powers,
  duration_days: 180,
  status: "accepted",
  created_at: "2026-11-01T12:00:00Z",
  accepted_at: "2026-11-01T12:00:00Z",
  ends_at: "2099-05-01T12:00:00Z",
  ...overrides,
});
const useHeld = (...grants: unknown[]) =>
  server.use(http.get(api("/api/patients/proxies/held"), () => page(grants)));

const view = (
  profile: Parameters<ReturnType<typeof useActiveProfileStore.getState>["switchTo"]>[1],
) => useActiveProfileStore.getState().switchTo("me", profile);

beforeEach(() => {
  resetFamilyMocks();
  navigate.mockClear();
  useActiveProfileStore.getState().reset();
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      role: "patient",
      hin: me.hin,
    },
  });
});

const openMenu = async (user: ReturnType<typeof renderWithRouter>["user"]) => {
  await user.click(await screen.findByRole("button", { name: /Whose record\?/ }));
  return screen.findByRole("menu");
};

describe("Whose record?", () => {
  it("lists the patient, their dependants and accepted grants, then their account", async () => {
    useHeld(
      heldGrant(["view", "book", "message"]),
      heldGrant(["view"], {
        sqid: "grant-pending",
        status: "pending",
        accepted_at: null,
        ends_at: null,
        patient_info: { ...grace, hin: "1", firstname: "Bisi" },
      }),
    );
    const { user } = renderWithRouter(
      <PatientShell pathname="/patient">
        <p>Page</p>
      </PatientShell>,
    );
    const menu = await openMenu(user);
    expect(within(menu).getByText("Whose record?")).toBeInTheDocument();
    expect(
      await within(menu).findByRole("menuitem", { name: /Damilola Adeyemi/ }),
    ).toHaveTextContent(/Dependent.*Your child · 6 years/);
    expect(within(menu).getByRole("menuitem", { name: /Chinonso Okafor \(you\)/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(await within(menu).findByRole("menuitem", { name: /Grace Adeyemi/ })).toHaveTextContent(
      /You help.*You are their child · View, Book, Message/,
    );
    // A request not yet accepted isn't a record they can open.
    expect(within(menu).queryByText(/Bisi/)).not.toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Manage family & proxy" })).toHaveAttribute(
      "href",
      "/patient/family",
    );
    expect(within(menu).getByRole("menuitem", { name: "Settings" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Log out" })).toBeInTheDocument();
  });

  it("switches to a dependant's record and back", async () => {
    useHeld();
    const { user } = renderWithRouter(
      <PatientShell pathname="/patient">
        <ProfileHome />
      </PatientShell>,
    );
    expect(await screen.findByText(/Welcome, Chinonso/)).toBeInTheDocument();
    const menu = await openMenu(user);
    await user.click(await within(menu).findByRole("menuitem", { name: /Damilola Adeyemi/ }));
    expect(navigate).toHaveBeenCalledWith({ to: "/patient" });
    expect(useActiveProfileStore.getState().profile).toEqual({
      kind: "dependant",
      hin: "55120934",
    });

    const banner = await screen.findByRole("region", { name: "Whose record" });
    expect(banner).toHaveTextContent("You’re viewing Damilola Adeyemi’s record");
    expect(banner).toHaveTextContent("Dependent · 6 years · HIN 55120934");
    expect(await screen.findByText("Managed by you")).toBeInTheDocument();
    expect(screen.getAllByText("Damilola’s record").length).toBeGreaterThan(0);
    // His visit summaries, fetched by his HIN.
    expect(await screen.findByText("4 visits")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Growth/ })).toHaveAttribute(
      "href",
      "/patient/health/growth",
    );

    await user.click(within(banner).getByRole("button", { name: "Switch back to you" }));
    expect(useActiveProfileStore.getState().profile).toEqual({ kind: "self" });
    expect(await screen.findByText(/Welcome, Chinonso/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Whose record" })).not.toBeInTheDocument();
  });

  it("goes back to the patient's own record when the dependant is no longer linked", async () => {
    view({ kind: "dependant", hin: "000" });
    renderWithRouter(
      <PatientShell pathname="/patient">
        <ProfileHome />
      </PatientShell>,
    );
    await waitFor(() => expect(useActiveProfileStore.getState().profile).toEqual({ kind: "self" }));
  });
});

describe("Viewing a dependant", () => {
  beforeEach(() => view({ kind: "dependant", hin: "55120934" }));

  it("reads their medicines with X-Acting-For, not the patient's own", async () => {
    const sent = vi.fn();
    server.use(
      http.get(api("/api/pharmacy/patients/drug-records"), ({ request }) => {
        sent(request.headers.get("X-Acting-For"));
        return page([]);
      }),
    );
    renderWithRouter(
      <PatientShell pathname="/patient/health/medications">
        <MedicationsPage />
      </PatientShell>,
    );
    await waitFor(() => expect(sent).toHaveBeenCalledWith("55120934"));
    expect(screen.queryByText("Not available for Damilola yet")).not.toBeInTheDocument();
    expect(screen.queryByText(/Amlodipine/)).not.toBeInTheDocument();
  });

  it("lists their visits, and never the patient's own", async () => {
    renderWithRouter(
      <PatientShell pathname="/patient/health/visits">
        <VisitsPage />
      </PatientShell>,
    );
    expect(await screen.findByText(/Fever/)).toBeInTheDocument();
    expect(screen.queryByText(/Internal Medicine/)).not.toBeInTheDocument();
  });

  it("keeps a page the API doesn't serve for them yet held back", async () => {
    renderWithRouter(
      <PatientShell pathname="/patient/health/immunizations">
        <p>The patient’s own immunizations</p>
      </PatientShell>,
    );
    expect(await screen.findByText("Not available for Damilola yet")).toBeInTheDocument();
    expect(screen.queryByText("The patient’s own immunizations")).not.toBeInTheDocument();
  });
});

describe("A dependant's growth", () => {
  it("draws head circumference as a line over the WHO typical range", async () => {
    view({ kind: "dependant", hin: "55120934" });
    const { user } = renderWithRouter(
      <PatientShell pathname="/patient/health/growth">
        <GrowthPage />
      </PatientShell>,
    );
    await user.click(await screen.findByRole("tab", { name: "Head" }));
    const head = screen.getByRole("region", { name: "Head circumference" });
    expect(within(head).getByText("50th percentile")).toBeInTheDocument();
    expect(within(head).getByRole("table")).toHaveTextContent("Age 6 months44.5");
    expect(head).toHaveTextContent("Shaded area: WHO typical range for Damilola’s age and sex.");
  });
});

describe("Acting as a proxy", () => {
  it("shows what the grant allows and hides what it doesn't", async () => {
    useHeld(heldGrant(["view", "message"]));
    view({ kind: "proxy", grantId: "grant-grace", hin: "55190221" });
    renderWithRouter(
      <PatientShell pathname="/patient">
        <ProfileHome />
      </PatientShell>,
    );
    const banner = await screen.findByRole("region", { name: "Whose record" });
    expect(banner).toHaveTextContent("You’re helping Grace Adeyemi");
    expect(banner).toHaveTextContent(
      "You are their child · HIN 55190221 · Access until 1 May 2099",
    );
    expect(await screen.findByText("You’re her proxy")).toBeInTheDocument();

    const powers = screen.getByRole("list", { name: "Powers" });
    expect(within(powers).getByLabelText("View: allowed")).toBeInTheDocument();
    expect(within(powers).getByLabelText("Book: not allowed")).toBeInTheDocument();
    expect(within(powers).getByLabelText("Pay: not allowed")).toBeInTheDocument();

    // No "book": her real next appointment shows, but not Reschedule. No "pay": Bills is greyed out.
    const next = await screen.findByRole("region", { name: "Upcoming appointment" });
    expect(await within(next).findByText(/Musa Ibrahim/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reschedule" })).not.toBeInTheDocument();
    const record = screen.getByRole("region", { name: "Grace’s record" });
    expect(within(record).getByText("Grace hasn’t shared this with you")).toBeInTheDocument();
    expect(within(record).queryByRole("link", { name: /Bills/ })).not.toBeInTheDocument();
  });

  it("offers Reschedule when the grant includes booking", async () => {
    useHeld(heldGrant(["view", "book", "pay"]));
    view({ kind: "proxy", grantId: "grant-grace", hin: "55190221" });
    renderWithRouter(
      <PatientShell pathname="/patient">
        <ProfileHome />
      </PatientShell>,
    );
    expect(await screen.findByRole("button", { name: "Reschedule" })).toBeInTheDocument();
    const record = screen.getByRole("region", { name: "Grace’s record" });
    expect(within(record).getByRole("link", { name: /Bills/ })).toBeInTheDocument();
  });

  it("says a section wasn't shared when the grant lacks its power", async () => {
    useHeld(heldGrant(["view"]));
    view({ kind: "proxy", grantId: "grant-grace", hin: "55190221" });
    renderWithRouter(
      <PatientShell pathname="/patient/bills">
        <p>The patient’s own bills</p>
      </PatientShell>,
    );
    expect(await screen.findByText("Grace hasn’t shared this with you")).toBeInTheDocument();
    expect(screen.queryByText("The patient’s own bills")).not.toBeInTheDocument();
  });
});
