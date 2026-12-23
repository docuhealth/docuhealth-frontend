import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { env } from "@/env";
import { ticketDetailQuery } from "@/features/hospital-admin/api/pending-support";
import { SupportTicketDetails } from "@/features/hospital-admin/components/support-ticket-details";
import { SupportTickets } from "@/features/hospital-admin/components/support-tickets";
import { pickOption, renderWithRouter } from "@/test/render";

// The tickets are demo data until the API has them, so these run as the mock dev server does.
beforeEach(() => {
  env.VITE_ENABLE_MOCKS = true;
  return () => {
    env.VITE_ENABLE_MOCKS = false;
  };
});

/** The table; the phone's list shows the same tickets. */
const rows = async () =>
  within(await screen.findByRole("table"))
    .getAllByRole("row")
    .slice(1);

describe("the hospital's support tickets", () => {
  it("lists every ticket, with each tab's number and what's new", async () => {
    const { user } = renderWithRouter(<SupportTickets />);

    const table = await screen.findByRole("table");
    expect(await within(table).findByText("Issue with appointment scheduling")).toBeVisible();
    expect(within(table).getByText(/New reply/)).toBeVisible();
    expect(screen.getByRole("tab", { name: /All tickets/ })).toHaveTextContent("6");
    expect(screen.getByRole("tab", { name: /Open/ })).toHaveTextContent("2");
    expect(screen.getByRole("tab", { name: /Resolved/ })).toHaveTextContent("4");

    await user.click(screen.getByRole("tab", { name: /Resolved/ }));
    await waitFor(async () => expect(await rows()).toHaveLength(4));

    await user.click(screen.getByRole("tab", { name: /All tickets/ }));
    await user.type(screen.getByRole("searchbox", { name: "Search tickets" }), "#108169744");
    await waitFor(async () => expect(await rows()).toHaveLength(1));
    expect((await rows())[0]).toHaveTextContent("Wallet top-up not reflecting");

    await user.type(screen.getByRole("searchbox", { name: "Search tickets" }), "9");
    expect((await screen.findAllByText("No tickets match your search."))[0]).toBeVisible();
  });

  it("puts the tickets oldest first from the Last update heading", async () => {
    const { user } = renderWithRouter(<SupportTickets />);
    await waitFor(async () => expect(await rows()).toHaveLength(6));

    await user.click(screen.getByRole("button", { name: "Last update, latest first" }));
    await waitFor(async () =>
      expect((await rows())[0]).toHaveTextContent("Messages not delivering to patients"),
    );
  });

  it("sends a request, gives its number and lists it", async () => {
    const { user } = renderWithRouter(<SupportTickets />);
    await user.click(await screen.findByRole("button", { name: "Send request" }));
    const dialog = await screen.findByRole("dialog", { name: "Send a support request" });
    const send = within(dialog).getByRole("button", { name: "Send request" });

    await user.click(send);
    expect(await within(dialog).findByText("Give your request a title")).toBeVisible();
    expect(within(dialog).getByText("Select how urgent it is")).toBeVisible();

    await user.click(within(dialog).getByRole("combobox", { name: /Issue category/ }));
    await pickOption("Wallet");
    await user.type(within(dialog).getByLabelText(/Request title/), "Two charges for one plan");
    await user.type(within(dialog).getByLabelText(/Describe the issue/), "We paid twice today.");
    await user.click(within(dialog).getByRole("combobox", { name: /How urgent is it/ }));
    await pickOption("Medium");

    const attachment = within(dialog).getByLabelText("Attachment (optional)");
    const big = new File(["x"], "video.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    await user.upload(attachment, big);
    expect(await within(dialog).findByText("The file must be 10MB or less")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Remove video.png" }));
    await user.upload(attachment, new File(["x"], "receipt.pdf", { type: "application/pdf" }));
    expect(await within(dialog).findByText("receipt.pdf")).toBeVisible();
    await user.click(within(dialog).getByLabelText("Email me when support replies"));
    await user.click(send);

    const done = await screen.findByRole("dialog", { name: "Request sent!" });
    expect(done).toHaveTextContent(/as ticket #\d{9}\. We’ll reply by email/);
    await user.click(within(done).getByRole("button", { name: "Done" }));
    expect((await screen.findAllByText("Two charges for one plan"))[0]).toBeVisible();
    expect(screen.getByRole("tab", { name: /Open/ })).toHaveTextContent("3");
  });
});

it("has no tickets and says so on staging and live, where the API can't do them yet", async () => {
  env.VITE_ENABLE_MOCKS = false;
  renderWithRouter(<SupportTickets />);
  expect((await screen.findAllByText("No tickets yet"))[0]).toBeVisible();
  expect(screen.getByRole("tab", { name: /All tickets/ })).toHaveTextContent("0");
});

describe("a support ticket", () => {
  it("shows what was reported, how far it's got and the conversation, and sends a reply", async () => {
    const { user } = renderWithRouter(<SupportTicketDetails ticketId="108169854" />);

    expect(
      await screen.findByRole("heading", { name: "Issue with appointment scheduling" }),
    ).toBeVisible();
    const progress = screen.getByRole("region", { name: "Progress" });
    expect(within(progress).getByText("Fix in progress")).toHaveTextContent("Current step");
    const chat = screen.getByRole("region", { name: "Conversation" });
    expect(within(chat).getByText("4 messages")).toBeVisible();
    expect(within(chat).getByText("calendar-view.png")).toBeVisible();

    await user.type(
      within(chat).getByRole("textbox", { name: "Reply to DocuHealth Support" }),
      "It looks right now{Enter}",
    );
    expect(await within(chat).findByText("It looks right now")).toBeVisible();
    expect(within(chat).getByText("5 messages")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Reply to support" }));
    const dialog = await screen.findByRole("dialog", { name: "Reply to support" });
    await user.click(within(dialog).getByRole("button", { name: "Send reply" }));
    expect(within(dialog).getByText("Write your message")).toBeVisible();
    await user.type(within(dialog).getByLabelText(/Your message/), "One more thing");
    await user.click(within(dialog).getByRole("button", { name: "Send reply" }));
    expect(await within(chat).findByText("One more thing")).toBeVisible();
  });

  it("is marked as resolved, then reopened with what's still wrong", async () => {
    const { user, queryClient } = renderWithRouter(<SupportTicketDetails ticketId="108169887" />);
    await user.click(await screen.findByRole("button", { name: "Mark as resolved" }));

    expect(await screen.findByText(/Ticket marked as resolved by Kemi Adewale/)).toBeVisible();
    // Closed before support got to it: the steps that never happened aren't shown.
    const progress = screen.getByRole("region", { name: "Progress" });
    expect(within(progress).queryByText(/Under review|Fix/)).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();

    await user.click(screen.getAllByRole("button", { name: "Reopen ticket" })[0]!);
    const dialog = await screen.findByRole("dialog", { name: "Reopen ticket" });
    await user.type(within(dialog).getByLabelText(/What’s still happening/), "Still blank");
    await user.click(within(dialog).getByRole("button", { name: "Reopen ticket" }));

    const done = await screen.findByRole("dialog", { name: "Ticket reopened!" });
    expect(done).toHaveTextContent("We’ve moved #108169887 back to In progress.");
    await user.click(within(done).getByRole("button", { name: "Done" }));
    expect(await screen.findByText("Still blank")).toBeVisible();
    expect(queryClient.getQueryData(ticketDetailQuery("108169887").queryKey)?.status).toBe(
      "in_progress",
    );
  });
});
