import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import { env } from "@/env";
import { LoginForm } from "@/features/auth/components/login-form";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

it("says a closed account can't sign in, with a way to contact support", async () => {
  server.use(
    http.post(`${env.VITE_API_URL}/api/auth/login`, () =>
      HttpResponse.json(
        { detail: "This account was closed. Contact support to use DocuHealth again." },
        { status: 403 },
      ),
    ),
  );
  const { user } = renderWithRouter(<LoginForm audience="individual" />);
  const identifier = await screen.findByLabelText(/Email, phone number, or HIN/);
  await user.clear(identifier);
  await user.type(identifier, "ada@example.com");
  await user.clear(screen.getByLabelText("Password"));
  await user.type(screen.getByLabelText("Password"), "Welcome123!");
  await user.click(screen.getByRole("button", { name: "Log in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This account was closed.");
  expect(screen.getByRole("link", { name: "Contact support" })).toHaveAttribute(
    "href",
    "mailto:support@docuhealthservices.net",
  );
});
