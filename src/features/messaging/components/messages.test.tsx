import { screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { StaffMessagesPage } from "@/features/messaging/components/staff-messages-page";
import { MessagesPage } from "@/features/patient/components/messages-page";
import { pickOption, renderWithRouter } from "@/test/render";

// Against the mock server (src/mocks/patient-messages.ts): the patient's three chats, a left
// doctor's one read-only, and staff (a mock session with a role) seeing every patient's chats.

function Patient({ start = null }: { start?: string | null }) {
  const [chat, setChat] = useState(start);
  return <MessagesPage chatId={chat} onChat={setChat} />;
}

function Staff() {
  const [chat, setChat] = useState<string | null>(null);
  return <StaffMessagesPage chatId={chat} onChat={setChat} />;
}

const chats = () => screen.getByRole("list", { name: "Chats" });

describe("the patient's messages", () => {
  it("lists the chats and opens one", async () => {
    const { user } = renderWithRouter(<Patient />);
    const list = within(await screen.findByRole("list", { name: "Chats" }));
    expect(list.getByText("Dr. Adaeze Okafor")).toBeInTheDocument();
    expect(list.getByText("ABC Hospital Pharmacy")).toBeInTheDocument();
    expect(list.getByText("Anyone at this unit · ABC Hospital")).toBeInTheDocument();

    await user.click(list.getByText("ABC Hospital Pharmacy"));
    const thread = await screen.findByRole("region", { name: "Chat with ABC Hospital Pharmacy" });
    expect(
      await within(thread).findByText("Yes, you can pick it up from 10am tomorrow."),
    ).toBeInTheDocument();
    // Anyone at a unit is named, so the patient knows who answered.
    expect(within(thread).getByText("Kemi Ade · Pharmacist")).toBeInTheDocument();
  });

  it("sends a message", async () => {
    const { user } = renderWithRouter(<Patient start="chat-okafor" />);
    const thread = await screen.findByRole("region", { name: "Chat with Dr. Adaeze Okafor" });
    await within(thread).findByText("Please bring your BP log on Tuesday.");
    await user.type(
      within(thread).getByRole("textbox", { name: "Message" }),
      "See you Tuesday{Enter}",
    );
    expect(await within(thread).findByText("See you Tuesday")).toBeInTheDocument();
    await waitFor(() => expect(within(thread).queryByText("Sending…")).not.toBeInTheDocument());
    expect(await within(chats()).findByText("You: See you Tuesday")).toBeInTheDocument();
  });

  it("can't reply to a staff member who left, and offers a new chat there", async () => {
    const { user } = renderWithRouter(<Patient start="chat-bello" />);
    const thread = await screen.findByRole("region", { name: "Chat with Dr. Tunde Bello" });
    expect(await within(thread).findByText(/this staff member has left/)).toBeInTheDocument();
    expect(within(thread).queryByRole("textbox", { name: "Message" })).not.toBeInTheDocument();

    await user.click(within(thread).getByRole("button", { name: "New chat" }));
    const dialog = await screen.findByRole("dialog", { name: "New message" });
    expect(within(dialog).getByRole("combobox", { name: /What facility/ })).toHaveTextContent(
      "ABC Hospital",
    );
  });

  it("starts a chat with a unit's shared inbox", async () => {
    const { user } = renderWithRouter(<Patient />);
    await screen.findByRole("list", { name: "Chats" });
    await user.click(screen.getAllByRole("button", { name: "New chat" })[0]!);
    const dialog = await screen.findByRole("dialog", { name: "New message" });

    await user.click(within(dialog).getByRole("button", { name: "Start chat" }));
    expect(within(dialog).getByText("Choose a facility.")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("combobox", { name: /What facility/ }));
    await pickOption("City Radiology, Yaba, Lagos");
    await user.click(await within(dialog).findByRole("button", { name: "Radiologist" }));
    await user.click(within(dialog).getByRole("combobox", { name: /Who do you want/ }));
    await pickOption("Anyone at City Radiology");
    await user.click(within(dialog).getByRole("button", { name: "Start chat" }));

    expect(
      await screen.findByRole("region", { name: "Chat with City Radiology" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("No messages yet. Say hello to City Radiology."),
    ).toBeInTheDocument();
  });
});

describe("a staff member's messages", () => {
  afterEach(() => sessionStorage.removeItem("docuhealth-mock-session"));

  it("lists patients' chats and replies, with no way to start one", async () => {
    sessionStorage.setItem(
      "docuhealth-mock-session",
      JSON.stringify({ acting_as: [{ role: "doctor" }] }),
    );
    const { user } = renderWithRouter(<Staff />);
    expect(await screen.findByText("Amaka Nwosu")).toBeInTheDocument();
    expect(within(chats()).getByText("HIN 9876543210987 · Direct")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New chat" })).not.toBeInTheDocument();

    await user.click(within(chats()).getByText("Amaka Nwosu"));
    const thread = await screen.findByRole("region", { name: "Chat with Amaka Nwosu" });
    await within(thread).findByText("Doctor, can I take paracetamol with my new drugs?");
    await user.type(
      within(thread).getByRole("textbox", { name: "Message" }),
      "Yes, that's fine.{Enter}",
    );
    expect(await within(chats()).findByText("You: Yes, that's fine.")).toBeInTheDocument();
  });
});
