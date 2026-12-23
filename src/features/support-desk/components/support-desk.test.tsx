import { isRedirect } from "@tanstack/react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { env } from "@/env";
import { LoginForm } from "@/features/auth/components/login-form";
import { SupportTicketDetails } from "@/features/hospital-admin/components/support-ticket-details";
import { DeskHospitals } from "@/features/support-desk/components/desk-hospitals";
import { DeskHospitalTickets } from "@/features/support-desk/components/desk-hospital-tickets";
import { DeskOverview } from "@/features/support-desk/components/desk-overview";
import { DeskTicketDetails } from "@/features/support-desk/components/desk-ticket-details";
import { DeskTickets } from "@/features/support-desk/components/desk-tickets";
import { requireDashboard } from "@/lib/auth-guards";
import { getPostLoginDestination, useAuthStore } from "@/stores/auth-store";
import { pickOption, renderWithRouter } from "@/test/render";

// The hospitals' tickets are demo data until the API has them, so these run as the mock dev
// server does.
beforeEach(() => {
  env.VITE_ENABLE_MOCKS = true;
  return () => {
    env.VITE_ENABLE_MOCKS = false;
  };
});

/** The table; a narrow card's list shows the same rows. */
const rows = async () =>
  within(await screen.findByRole("table"))
    .getAllByRole("row")
    .slice(1);

describe("the support desk's overview", () => {
  it("greets, counts the tickets and lists what's waiting, most urgent first", async () => {
    renderWithRouter(<DeskOverview name="Obed" />);

    expect(await screen.findByRole("heading", { name: /^Good \w+, Obed$/ })).toBeVisible();
    expect(await screen.findByText(/3 new tickets waiting to be picked up/)).toBeVisible();
    const attention = (
      await screen.findByRole("heading", { name: "Needs your attention" })
    ).closest("section")!;
    const waiting = await within(attention).findAllByRole("listitem");
    expect(waiting).toHaveLength(5);
    expect(waiting[0]).toHaveTextContent(/NewHigh/);
    expect(within(attention).getAllByText("Hospital replied").length).toBeGreaterThan(0);
    // Five to a page here.
    await waitFor(async () => expect(await rows()).toHaveLength(5));
  });

  it("is empty and says so on staging and live, where the API has no hospital tickets", async () => {
    env.VITE_ENABLE_MOCKS = false;
    renderWithRouter(<DeskOverview name={null} />);
    expect(await screen.findByText("You’re all caught up")).toBeVisible();
    expect(screen.getByText(/Everything hospitals need from you/)).toBeVisible();
    expect(screen.getAllByText("No tickets yet").length).toBeGreaterThan(4);
  });
});

describe("the hospitals' tickets", () => {
  it("shows each status's number, and finds tickets by hospital", async () => {
    const { user } = renderWithRouter(<DeskTickets />);
    await waitFor(async () => expect(await rows()).toHaveLength(10));
    expect(screen.getByRole("tab", { name: /All tickets/ })).toHaveTextContent("24");
    expect(screen.getByRole("tab", { name: /New/ })).toHaveTextContent("3");
    expect(screen.getByRole("tab", { name: /In progress/ })).toHaveTextContent("7");
    expect(screen.getByRole("tab", { name: /Resolved/ })).toHaveTextContent("14");

    await user.type(screen.getByRole("searchbox", { name: "Search tickets" }), "jarus");
    await waitFor(async () => expect(await rows()).toHaveLength(5));
    await user.clear(screen.getByRole("searchbox", { name: "Search tickets" }));

    await user.click(screen.getByRole("combobox", { name: "Hospital" }));
    await pickOption("Eko Hospital");
    await user.click(screen.getByRole("tab", { name: /New/ }));
    await waitFor(async () => {
      const [only, ...others] = await rows();
      expect(only).toHaveTextContent("Referral letter PDF cuts off the barcode");
      expect(others).toHaveLength(0);
    });
  });

  it("picks up a new ticket by answering it, resolves it, and the hospital sees both", async () => {
    const desk = renderWithRouter(<DeskTicketDetails ticketId="108169887" />);
    const { user } = desk;
    expect(await screen.findByText("Waiting to be picked up")).toBeVisible();

    await user.type(
      screen.getByRole("textbox", { name: "Reply to Lagos University Teaching Hospital" }),
      "We’re looking into it{Enter}",
    );
    const chat = screen.getByRole("region", { name: "Conversation" });
    expect(await within(chat).findByText("We’re looking into it")).toBeVisible();
    expect(screen.getByText("Assigned to you")).toBeVisible();
    const progress = screen.getByRole("region", { name: "Progress" });
    expect(within(progress).getByText("Fix in progress")).toHaveTextContent("Current step");

    await user.click(screen.getByRole("button", { name: "Mark as resolved" }));
    const dialog = await screen.findByRole("dialog", { name: "Mark as resolved" });
    await user.type(within(dialog).getByLabelText(/What fixed it/), "A bad link was repaired");
    await user.click(within(dialog).getByRole("button", { name: "Mark as resolved" }));
    expect(await within(progress).findByText(/A bad link was repaired/)).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    desk.unmount();

    renderWithRouter(<SupportTicketDetails ticketId="108169887" />);
    expect(await screen.findByText("We’re looking into it")).toBeVisible();
    expect(screen.getByText(/A bad link was repaired/)).toBeVisible();
    expect(screen.getByText("Fixed by DocuHealth Support")).toBeVisible();
  });

  it("puts a resolved ticket back in progress with Change status", async () => {
    const { user } = renderWithRouter(<DeskTicketDetails ticketId="108169809" />);
    await user.click(await screen.findByRole("button", { name: "Change status" }));
    const dialog = await screen.findByRole("dialog", { name: "Change status" });
    await user.click(within(dialog).getByRole("combobox", { name: "Status" }));
    await pickOption("In progress");
    await user.click(within(dialog).getByRole("button", { name: "Save status" }));
    expect(await screen.findByRole("textbox", { name: /^Reply to/ })).toBeVisible();
    expect(screen.getByRole("button", { name: "Mark as resolved" })).toBeVisible();
  });
});

describe("the hospitals", () => {
  it("lists them by plan, and one hospital's tickets", async () => {
    const list = renderWithRouter(<DeskHospitals />);
    await waitFor(async () => expect(await rows()).toHaveLength(5));
    await list.user.click(screen.getByRole("tab", { name: /Enterprise/ }));
    await waitFor(async () => expect(await rows()).toHaveLength(2));
    // The tab has already chosen the plan.
    expect(screen.queryByRole("combobox", { name: "Plan" })).toBeNull();
    list.unmount();

    renderWithRouter(<DeskHospitalTickets hospitalId="jarus" />);
    expect(await screen.findByRole("link", { name: "Email hospital" })).toHaveAttribute(
      "href",
      "mailto:it@jarus.example.com",
    );
    await waitFor(async () => expect(await rows()).toHaveLength(5));
    expect((await rows())[0]).toHaveTextContent("By Esther Ibe");
  });
});

describe("who can open the support desk", () => {
  afterEach(() => useAuthStore.getState().clearSession());
  const signIn = (role: string) =>
    useAuthStore.getState().setSession({ user: { id: "1", name: "A", email: "a@b.c", role } });

  it("sends someone on the desk there after logging in", async () => {
    const { user } = renderWithRouter(<LoginForm audience="support" />);
    const identifier = await screen.findByLabelText("Email address");
    // Dev prefill may have filled the form in.
    await user.clear(identifier);
    await user.type(identifier, "support@example.com");
    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(useAuthStore.getState().session).not.toBeNull());
    expect(getPostLoginDestination(useAuthStore.getState().session)).toBe("/support");
  });

  /** Where the guard sends whoever is signed in; null when it lets them in. */
  function sentTo(dashboard: Parameters<typeof requireDashboard>[0]) {
    try {
      requireDashboard(dashboard);
      return null;
    } catch (error) {
      if (!isRedirect(error)) throw error;
      return error.options.to;
    }
  }

  it("keeps an admin who logs in on the support site on the desk", () => {
    signIn("dhadmin");
    expect(getPostLoginDestination(useAuthStore.getState().session, "support")).toBe("/support");
    expect(getPostLoginDestination(useAuthStore.getState().session)).toBe("/admin");
  });

  it("lets DocuHealth's admins in too, but the desk not into the admin's dashboard", () => {
    signIn("dhadmin");
    expect(sentTo("/support")).toBeNull();
    signIn("support");
    expect(sentTo("/support")).toBeNull();
    expect(sentTo("/admin")).toBe("/support");
    signIn("doctor");
    expect(sentTo("/support")).not.toBeNull();
  });
});
