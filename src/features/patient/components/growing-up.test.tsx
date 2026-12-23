import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DependantDetails } from "@/features/patient/components/dependant-details";
import { FamilyPage } from "@/features/patient/components/family-page";
import { PrivacyConsentTab } from "@/features/patient/components/privacy-consent-tab";
import { PrivateVisitsPage } from "@/features/patient/components/private-visits-page";
import { RecordAccessPage } from "@/features/patient/components/record-access-page";
import { type Person, seun, temi } from "@/mocks/demo-people";
import { resetFamilyMocks } from "@/mocks/patient-family";
import { saveMockSession } from "@/mocks/auth";
import { useActiveProfileStore } from "@/stores/active-profile-store";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// The teen's privacy pages, and what turning 18 changes for them and their parent. All of it but
// the proxy grant is TODO(api) pending data, so the mock dev server is switched on here.
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<{ env: object }>();
  return { env: { ...actual.env, VITE_ENABLE_MOCKS: true } };
});

const navigate = vi.fn();
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNavigate: () => navigate,
}));

/** Sign in as the parent, or as one of the demo's children. */
function signIn(person?: Person) {
  const { hin, firstname, lastname } = person ?? {
    hin: "1234567890123",
    firstname: "Chinonso",
    lastname: "Okafor",
  };
  saveMockSession({ hin, firstname, lastname });
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: { id: hin, name: `${firstname} ${lastname}`, email: "", role: "patient", hin },
  });
}

beforeEach(() => {
  resetFamilyMocks();
  navigate.mockClear();
});

describe("A teen's privacy pages", () => {
  it("lists the visits their guardian can't see, and opens one", async () => {
    signIn(temi);
    const { user } = renderWithRouter(<PrivateVisitsPage />);
    const visits = await screen.findByRole("list", { name: "Private visits" });
    expect(within(visits).getAllByRole("listitem")).toHaveLength(3);
    expect(await screen.findByText("Adolescent")).toBeInTheDocument();
    await user.click(within(visits).getByRole("button", { name: /Consultation notes/ }));
    expect(await screen.findByRole("dialog", { name: "Consultation notes" })).toHaveTextContent(
      "Dr. Amaka Nwosu",
    );
  });

  it("shows who can see the record", async () => {
    signIn(temi);
    renderWithRouter(<RecordAccessPage />);
    const people = await screen.findByRole("list", { name: "People with access" });
    expect(await within(people).findByText("Chinonso Okafor")).toBeInTheDocument();
    expect(people).toHaveTextContent("Guardian · Sees your record except private health");
    expect(people).toHaveTextContent("ABC Hospital · Full access, including private health");
    expect(screen.getByRole("list", { name: "Recent activity" })).toHaveTextContent(
      "Chinonso viewed your vaccinations",
    );
  });
});

describe("After turning 18", () => {
  it("lets the new adult share part of the record with a parent, and the parent use it", async () => {
    signIn(seun);
    const first = renderWithRouter(<PrivacyConsentTab />);
    const access = await screen.findByRole("switch", { name: /Chinonso Okafor/ });
    expect(access).not.toBeChecked();
    expect(screen.getByText(/Parent · Access ended/)).toBeInTheDocument();
    await first.user.click(access);
    expect(await screen.findByText("What Chinonso can do")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "View my records" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Message my care team" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "60 days" })).toBeChecked();
    expect(screen.queryByRole("radio", { name: "No end" })).not.toBeInTheDocument();
    first.unmount();

    signIn();
    const second = renderWithRouter(<DependantDetails hin={seun.hin} />);
    expect(await screen.findByText("You have limited access")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "" })).toHaveTextContent("MessagesNot shared with you");
    await second.user.click(screen.getByRole("button", { name: "View records" }));
    expect(useActiveProfileStore.getState().profile).toMatchObject({
      kind: "proxy",
      hin: seun.hin,
    });
    expect(navigate).toHaveBeenCalledWith({ to: "/patient" });

    await second.user.click(screen.getByRole("button", { name: "Stop my access" }));
    const confirm = await screen.findByRole("dialog", { name: "Stop access" });
    await second.user.click(within(confirm).getByRole("button", { name: "Stop access" }));
    expect(await screen.findByText("Your access has ended")).toBeInTheDocument();
  });

  it("tells the parent their access ended, and takes the person off their list", async () => {
    signIn();
    const list = renderWithRouter(<FamilyPage />);
    const row = await screen.findByRole("link", { name: /Seun Adeyemi/ });
    expect(row).toHaveTextContent("Access ended");
    list.unmount();

    const { user } = renderWithRouter(<DependantDetails hin={seun.hin} />);
    expect(await screen.findByText("Your access has ended")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove dependent" }));
    const confirm = await screen.findByRole("dialog", { name: "Remove dependent" });
    await user.click(within(confirm).getByRole("button", { name: "Remove" }));
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/patient/family" }));
  });
});
