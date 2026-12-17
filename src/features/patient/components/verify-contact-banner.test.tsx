import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { VerifyContactBanner } from "@/features/patient/components/verify-contact-banner";
import { useAuthStore } from "@/stores/auth-store";
import { renderWithRouter } from "@/test/render";

const signIn = (user: { phoneVerified?: boolean; emailVerified?: boolean }) =>
  useAuthStore.getState().setSession({
    accountType: "patient",
    user: {
      id: "me",
      name: "Chinonso Okafor",
      email: "c@example.com",
      role: "patient",
      phone: "+2348031234567",
      ...user,
    },
  });

describe("VerifyContactBanner", () => {
  afterEach(() => useAuthStore.getState().clearSession());

  it("asks to verify a phone that was never proven, and links to settings", async () => {
    signIn({ phoneVerified: false, emailVerified: true });
    renderWithRouter(<VerifyContactBanner />);
    expect(
      await screen.findByRole("heading", { name: "Verify your phone number" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Verify now" })).toHaveAttribute(
      "href",
      "/patient/settings",
    );
  });

  it("names both when neither is proven", async () => {
    signIn({ phoneVerified: false, emailVerified: false });
    renderWithRouter(<VerifyContactBanner />);
    expect(
      await screen.findByRole("heading", { name: "Verify your phone number and email" }),
    ).toBeInTheDocument();
  });

  it("shows nothing once both are proven, or when the API doesn't say", async () => {
    signIn({ phoneVerified: true, emailVerified: true });
    const { unmount } = renderWithRouter(<VerifyContactBanner />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("heading")).toBeNull();
    unmount();
    signIn({});
    renderWithRouter(<VerifyContactBanner />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
