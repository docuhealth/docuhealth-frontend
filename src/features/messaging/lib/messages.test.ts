import { describe, expect, it } from "vitest";
import {
  type ChatMessage,
  type Conversation,
  mergeMessages,
} from "@/features/messaging/api/messaging";
import {
  byDay,
  chatGroups,
  chatSubtitle,
  chatTime,
  chatTitle,
  filterChats,
  lastLine,
  messageMeta,
  messageSide,
  senderLine,
  unreadCount,
} from "@/features/messaging/lib/messages";

const abc = { id: "hosp-abc", name: "ABC Hospital", type: "hospital" };
const pharmacy = { id: "arm-pharm", name: "ABC Pharmacy", type: "pharmacy" };

const chat = (fields: Partial<Conversation> = {}): Conversation => ({
  id: "chat",
  unit: false,
  patient: { hin: "1234567890123", name: "Chinonso Okafor" },
  staff: {
    id: "staff-1",
    name: "Adaeze Okafor",
    role: "doctor",
    specialization: "Internal Medicine",
  },
  facility: abc,
  group: abc,
  lastMessage: null,
  lastMessageAt: null,
  unread: 0,
  canReply: true,
  ...fields,
});

const sender = (fields: Partial<ChatMessage["sender"]> = {}): ChatMessage["sender"] => ({
  name: "Adaeze Okafor",
  role: "doctor",
  facility: "ABC Hospital",
  patientSide: false,
  forPatient: false,
  ...fields,
});

const message = (fields: Partial<ChatMessage> = {}): ChatMessage => ({
  id: "m",
  seq: 1,
  clientId: null,
  body: "Hello",
  deleted: false,
  at: "2026-11-25T09:00:00",
  mine: false,
  readByStaff: false,
  sender: sender(),
  ...fields,
});

const unitChat = chat({ unit: true, staff: null, facility: pharmacy, group: abc });

describe("who a chat is with", () => {
  it("names the person or the unit for the patient, and the patient for staff", () => {
    expect(chatTitle(chat(), "patient")).toBe("Dr. Adaeze Okafor");
    expect(chatSubtitle(chat(), "patient")).toBe("Internal Medicine · ABC Hospital");
    expect(chatTitle(unitChat, "patient")).toBe("ABC Pharmacy");
    expect(chatSubtitle(unitChat, "patient")).toBe("Anyone at this unit · ABC Hospital");
    expect(chatTitle(chat(), "staff")).toBe("Chinonso Okafor");
    expect(chatSubtitle(chat(), "staff")).toBe("HIN 1234567890123 · Direct");
    expect(chatSubtitle(unitChat, "staff")).toBe("HIN 1234567890123 · ABC Pharmacy inbox");
  });

  it("previews the last message", () => {
    expect(lastLine(chat())).toBe("No messages yet");
    expect(lastLine(chat({ lastMessage: message({ mine: true, body: "Thanks" }) }))).toBe(
      "You: Thanks",
    );
    expect(lastLine(chat({ lastMessage: message({ deleted: true, body: "" }) }))).toBe(
      "This message was deleted",
    );
  });
});

describe("the chats", () => {
  const chats = [
    chat({ id: "1", unread: 2 }),
    { ...unitChat, id: "2", unread: 1 },
    chat({
      id: "3",
      group: { id: "luth", name: "LUTH", type: "hospital" },
      staff: null,
      unit: true,
      facility: { id: "luth", name: "LUTH", type: "hospital" },
    }),
  ];

  it("adds up the unread and lists the facilities once", () => {
    expect(unreadCount(chats)).toBe(3);
    expect(chatGroups(chats)).toEqual(["ABC Hospital", "LUTH"]);
  });

  it("filters by name, HIN for staff, and facility", () => {
    expect(
      filterChats(chats, "patient", { search: "pharm", group: null }).map((each) => each.id),
    ).toEqual(["2"]);
    expect(
      filterChats(chats, "patient", { search: "", group: "LUTH" }).map((each) => each.id),
    ).toEqual(["3"]);
    expect(filterChats(chats, "staff", { search: "1234", group: null })).toHaveLength(3);
  });
});

describe("messages", () => {
  it("merges by seq, oldest first, once each", () => {
    const merged = mergeMessages(
      [message({ seq: 1 }), message({ seq: 2, body: "old" })],
      [message({ seq: 3 }), message({ seq: 2, body: "deleted", deleted: true })],
    );
    expect(merged.map((each) => each.seq)).toEqual([1, 2, 3]);
    expect(merged[1]!.deleted).toBe(true);
  });

  it("puts each side's messages on the right for that side", () => {
    const fromPatient = message({ sender: sender({ patientSide: true, role: null }) });
    expect(messageSide(fromPatient, "patient")).toBe("ours");
    expect(messageSide(fromPatient, "staff")).toBe("theirs");
    expect(messageSide(message(), "staff")).toBe("ours");
    expect(messageSide(message({ mine: true }), "patient")).toBe("ours");
  });

  it("says who typed it when that isn't plain", () => {
    const guardian = message({
      sender: sender({ name: "Ada Obi", role: null, patientSide: true, forPatient: true }),
    });
    expect(senderLine(guardian, chat(), "staff")).toBe("Ada Obi, for the patient");
    expect(senderLine(guardian, chat(), "patient")).toBe("Ada Obi, for the patient");
    // A doctor in a direct chat is plain; anyone in a unit inbox is named.
    expect(senderLine(message(), chat(), "patient")).toBeNull();
    expect(
      senderLine(
        message({ sender: sender({ name: "Kemi Ade", role: "pharmacist" }) }),
        unitChat,
        "patient",
      ),
    ).toBe("Kemi Ade · Pharmacist");
    // A colleague's reply in a unit inbox, on the staff side.
    expect(
      senderLine(
        message({ sender: sender({ name: "Kemi Ade", role: "pharmacist" }) }),
        unitChat,
        "staff",
      ),
    ).toBe("Kemi Ade · Pharmacist");
  });

  it("shows Read once staff have read the patient's", () => {
    const sent = message({ mine: true, readByStaff: true, at: "2026-11-25T09:40:00" });
    expect(messageMeta(sent, "patient")).toMatch(/^You · 9:40.* · Read$/);
    expect(messageMeta(sent, "staff")).toMatch(/^You · 9:40 AM$/);
    expect(messageMeta(message({ at: "2026-11-25T09:40:00" }), "patient")).toMatch(/^9:40 AM$/);
  });

  it("groups by day and times the rows", () => {
    const now = new Date("2026-11-25T12:00:00");
    const days = byDay(
      [message({ at: "2026-11-25T09:00:00" }), message({ at: "2026-11-24T09:00:00" })],
      now,
    );
    expect(days.map((day) => day.label)).toEqual(["Yesterday", "Today"]);
    expect(chatTime("2026-11-25T11:35:00", now)).toBe("25m");
    expect(chatTime("2026-11-25T09:00:00", now)).toBe("3hr");
    expect(chatTime("2026-11-24T09:00:00", now)).toBe("Yesterday");
  });
});
