import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { DependantDetails } from "@/features/patient/components/dependant-details";
import { env } from "@/env";
import { yearsAgo } from "@/mocks/demo-people";
import { server } from "@/mocks/node";
import { resetFamilyMocks } from "@/mocks/patient-family";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// A guardian giving a dependant their own login. The demo family (src/mocks/patient-family.ts) has
// Temi, 13, and Damilola, 6. Off the mock dev server, as here, the guardian is told the truth of
// today's API: their access ends.

const api = (path: string) => `${env.VITE_API_URL}${path}`;
const page = (results: unknown[]) =>
  HttpResponse.json({ count: results.length, next: null, previous: null, results });
const TEMI = "55190117";

beforeEach(() => {
  resetFamilyMocks();
  useAuthStore.getState().setSession({
    accountType: "patient",
    actingAs: [{ as: "self" }],
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      phone: "+2348031234567",
      role: "patient",
      hin: "1234567890123",
    },
  });
});

describe("A dependant's own login", () => {
  it("isn't offered before 13", async () => {
    renderWithRouter(<DependantDetails hin="55120934" />);
    expect(await screen.findByText(/6 years/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Set up/ })).not.toBeInTheDocument();
  });

  it("sends the code to the teen's own phone, never the guardian's", async () => {
    let sent: unknown;
    server.use(
      http.post(api("/api/auth/signup/upgrade"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ detail: "Sent.", destination: "+234••••••4471" });
      }),
    );
    const { user } = renderWithRouter(<DependantDetails hin={TEMI} />);
    expect(await screen.findByText("Child → Teen")).toBeInTheDocument();
    expect(screen.getByText(/Your access ends when they finish/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Set up teen account" }));

    let dialog = await screen.findByRole("dialog", { name: "Upgrade account" });
    expect(dialog).toHaveTextContent("Temi Adeyemi");
    expect(dialog).toHaveTextContent("Your access ends");
    expect(within(dialog).getByRole("button", { name: "Remind me later" })).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Continue" }));

    dialog = await screen.findByRole("dialog", { name: "Where to send the invite?" });
    const phone = within(dialog).getByLabelText(/Phone number/);
    const send = within(dialog).getByRole("button", { name: "Send invite" });
    await user.type(phone, "08031234567");
    await user.click(send);
    expect(await within(dialog).findByText("Use their own number, not yours")).toBeInTheDocument();
    expect(sent).toBeUndefined();

    await user.clear(phone);
    await user.type(phone, "0803 555 4471");
    await user.click(send);
    dialog = await screen.findByRole("dialog", { name: "Invite sent!" });
    expect(sent).toEqual({ dependant: TEMI, phone: "0803 555 4471" });
    expect(dialog).toHaveTextContent("+234••••••4471");
    expect(dialog).toHaveTextContent("/activate-account");
  });

  it("says why a number was refused, and can send to an email instead", async () => {
    const { user } = renderWithRouter(<DependantDetails hin={TEMI} />);
    await user.click(await screen.findByRole("button", { name: "Set up teen account" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    await user.type(await screen.findByLabelText(/Phone number/), "08035559999");
    await user.click(screen.getByRole("button", { name: "Send invite" }));
    expect(await screen.findByText(/This phone number cannot be used/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Use email instead" }));
    await user.type(await screen.findByLabelText(/Email/), "temi@example.com");
    await user.click(screen.getByRole("button", { name: "Send invite" }));
    expect(await screen.findByRole("dialog", { name: "Invite sent!" })).toHaveTextContent(
      "t***@example.com",
    );
  });

  it("calls someone of 18 an adult", async () => {
    const adult = { hin: "1", firstname: "Ada", lastname: "Obi", gender: "female" };
    server.use(
      http.get(api("/api/patients/dependants"), () => page([{ ...adult, dob: yearsAgo(19) }])),
    );
    renderWithRouter(<DependantDetails hin="1" />);
    expect(await screen.findByText("Child → Adult")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set up their own account" })).toBeInTheDocument();
  });
});
