import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import { SettingsSubscriptionTab } from "@/features/patient/components/settings-subscription-tab";
import { VitalSignsPage } from "@/features/patient/components/vital-signs-page";
import { server } from "@/mocks/node";
import { renderWithRouter } from "@/test/render";

const api = (path: string) => `${env.VITE_API_URL}/api${path}`;

const subscription = (status: string, fields: Record<string, unknown> = {}) => ({
  status,
  plan: {
    name: "Basic",
    interval: "monthly",
    price: 1500,
    features: ["Vital signs"],
    paystack_plan_code: "PLN_1",
  },
  start_date: "2026-12-01T10:00:00Z",
  next_payment_date: "2027-01-01T10:00:00Z",
  end_date: null,
  grace_period_ends_at: null,
  can_cancel: status === "active" || status === "attention",
  can_resume: status === "non_renewing",
  ...fields,
});

/** Serves this subscription; null is the API's empty body. */
let current: ReturnType<typeof subscription> | null = null;
beforeEach(() => {
  current = null;
  server.use(
    http.get(api("/payments/subscription"), () =>
      current ? HttpResponse.json(current) : new HttpResponse(null, { status: 200 }),
    ),
  );
});

describe("Subscription", () => {
  it("offers the plans with none, and goes to Paystack to pay", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue({ opener: window } as Window);
    const { user } = renderWithRouter(<SettingsSubscriptionTab />);
    expect(await screen.findByText("You don’t have a plan yet.")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Choose Basic" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose Basic" });
    await user.click(within(dialog).getByRole("button", { name: "Continue to payment" }));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith("https://checkout.paystack.com/mock", "_blank"),
    );
    open.mockRestore();
  });

  it("asks for a verified email first", async () => {
    server.use(
      http.post(api("/payments/subscribe"), () =>
        HttpResponse.json({ code: "email_required", detail: "Add an email." }, { status: 400 }),
      ),
    );
    const { user } = renderWithRouter(<SettingsSubscriptionTab />);
    await user.click(await screen.findByRole("button", { name: "Choose Basic" }));
    await user.click(await screen.findByRole("button", { name: "Continue to payment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("verified email address");
  });

  it("cancels, waiting until the status moves", async () => {
    current = subscription("active");
    server.use(http.post(api("/payments/cancel"), () => new HttpResponse(null, { status: 200 })));
    const { user } = renderWithRouter(<SettingsSubscriptionTab />);
    await user.click(await screen.findByRole("button", { name: "Cancel plan" }));
    const dialog = await screen.findByRole("dialog", { name: "Cancel your plan?" });
    expect(dialog).toHaveTextContent("You keep access until 1 Jan 2027");
    await user.click(within(dialog).getByRole("button", { name: "Cancel plan" }));
    expect(await screen.findByText(/Updating your plan/)).toBeInTheDocument();
    current = subscription("non_renewing");
    expect(
      await screen.findByRole("button", { name: "Resume plan" }, { timeout: 4500 }),
    ).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("You keep access until 1 Jan 2027.");
  });

  it("warns when a renewal failed", async () => {
    current = subscription("attention", { grace_period_ends_at: "2027-01-05T10:00:00Z" });
    renderWithRouter(<SettingsSubscriptionTab />);
    expect(await screen.findByText("Payment failed")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("You keep access until 5 Jan 2027.");
  });

  it("asks to subscribe where vital signs need a plan", async () => {
    server.use(
      http.get(api("/records/vital-signs/mine"), () =>
        HttpResponse.json({ detail: "No.", code: "subscription_required" }, { status: 403 }),
      ),
    );
    renderWithRouter(<VitalSignsPage />);
    expect(await screen.findByRole("link", { name: "See plans" })).toHaveAttribute(
      "href",
      "/patient/settings?tab=subscription",
    );
    expect(screen.queryByText("No vital signs yet")).not.toBeInTheDocument();
  });
});
