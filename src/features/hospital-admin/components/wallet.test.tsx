import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HospitalPlans } from "@/features/hospital-admin/components/hospital-plans";
import { Wallet } from "@/features/hospital-admin/components/wallet";
import { renderWithProviders } from "@/test/render";

describe("Wallet", () => {
  it("says the balance isn't available yet, and that the plans are coming soon", async () => {
    renderWithProviders(<Wallet />);
    expect(await screen.findByText("Free plan")).toBeInTheDocument();
    expect(screen.getByText("Not available yet")).toBeInTheDocument();
    const plans = screen.getByRole("region", { name: "Subscription plans" });
    expect(plans).toHaveTextContent("Coming soon");
    expect(
      within(plans).getByRole("link", { name: "admin@docuhealthservices.net" }),
    ).toHaveAttribute("href", "mailto:admin@docuhealthservices.net");
    expect(within(plans).queryByText(/₦/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Choose/ })).not.toBeInTheDocument();
  });
});

// Hidden on the Wallet page for now, and kept working for when they're back.
describe("HospitalPlans", () => {
  it("shows each plan's price", async () => {
    renderWithProviders(<HospitalPlans />);
    expect(await screen.findByText("₦10,000")).toBeInTheDocument();
    expect(screen.getByText("₦117,000")).toBeInTheDocument();
  });

  it("subscribes to a plan, opening Paystack's checkout", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { user } = renderWithProviders(<HospitalPlans />);
    await user.click(await screen.findByRole("button", { name: "Choose Monthly Plan" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose Monthly Plan" });
    await user.click(within(dialog).getByRole("button", { name: "Continue to payment" }));

    expect(
      await screen.findByText("Finish paying on Paystack. Your plan starts once it’s paid."),
    ).toBeInTheDocument();
    expect(open).toHaveBeenCalledWith("https://checkout.paystack.com/mock", "_blank", "noopener");
    // The mock takes the payment at once.
    expect(await screen.findByRole("button", { name: "Current plan" })).toBeDisabled();
    open.mockRestore();
  });
});
