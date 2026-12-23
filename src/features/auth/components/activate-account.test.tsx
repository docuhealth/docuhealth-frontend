import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActivateAccount } from "@/features/auth/components/activate-account";
import { env } from "@/env";
import { server } from "@/mocks/node";
import { upgrades } from "@/mocks/demo-people";
import { resetFamilyMocks } from "@/mocks/patient-family";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

// A teen finishing the login their guardian started (src/mocks/patient-family.ts).

const navigate = vi.fn();
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNavigate: () => navigate,
}));

const api = (path: string) => `${env.VITE_API_URL}${path}`;

beforeEach(() => {
  resetFamilyMocks();
  navigate.mockClear();
  upgrades.save({ "08035554471": "55190117" });
});

async function enterCode(code: string) {
  const { user } = renderWithRouter(<ActivateAccount />);
  await user.type(await screen.findByLabelText(/Phone number/), "08035554471");
  await user.click(screen.getByRole("button", { name: "Continue" }));
  const input = await screen.findByLabelText("Verification code");
  // The dev server fills one in.
  await user.clear(input);
  await user.type(input, code);
  await user.click(screen.getByRole("button", { name: "Continue" }));
  return user;
}

describe("Activating an account a guardian set up", () => {
  it("checks the code, takes a password and shows the same HIN", async () => {
    let sent: unknown;
    server.use(
      http.post(api("/api/auth/signup/upgrade/complete"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          hin: "55190117",
          firstname: "Temi",
          lastname: "Adeyemi",
          next_step: "nin_not_verified",
          acting_as: [{ type: "self" }],
        });
      }),
    );
    const user = await enterCode("123456");
    expect(await screen.findByText("Create your login")).toBeInTheDocument();
    // The API doesn't take a date of birth, so it isn't asked for.
    expect(screen.queryByLabelText(/Date of Birth/)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Password/), "sunflower-1");
    await user.type(screen.getByLabelText(/^Confirm Password/), "sunflower-2");
    await user.click(screen.getByRole("button", { name: "Create Account" }));
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/^Confirm Password/));
    await user.type(screen.getByLabelText(/^Confirm Password/), "sunflower-1");
    await user.click(screen.getByRole("button", { name: "Create Account" }));

    const dialog = await screen.findByRole("dialog", { name: "Account created!" });
    expect(sent).toEqual({ signup_token: "upgrade-55190117", password: "sunflower-1" });
    expect(dialog).toHaveTextContent("55190117");
    // Not signed in on this page until they've read their HIN.
    expect(useAuthStore.getState().session).toBeNull();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(useAuthStore.getState().session?.user.hin).toBe("55190117");
    expect(navigate).toHaveBeenCalledWith({ to: "/verify-nin" });
  });

  it("stays on the code when it's wrong, and says who can send another", async () => {
    await enterCode("000000");
    expect(await screen.findByText("Verify account")).toBeInTheDocument();
    expect(screen.getByText(/Ask your guardian to send the invite again/)).toBeInTheDocument();
    expect(screen.queryByText("Create your login")).not.toBeInTheDocument();
  });

  it("explains a number that already has an account", async () => {
    server.use(
      http.post(api("/api/auth/signup/verify-code"), () =>
        HttpResponse.json({ code: "account_exists", detail: "Exists." }, { status: 409 }),
      ),
    );
    await enterCode("123456");
    expect(await screen.findByText("This already has an account")).toBeInTheDocument();
  });
});
