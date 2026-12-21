import type { ChatMessage, Conversation, Side } from "@/features/messaging/api/messaging";
import { compareTimes } from "@/lib/compare-times";
import { formatDayMonth, formatTime } from "@/lib/format";
import { staffRoleLabels } from "@/lib/staff-profile";

// Working out the Messages screens' words from the chats, for the patient and for staff.

/** A message's longest allowed text. */
export const MESSAGE_MAX = 2000;

const roleWord = (role: string | null) =>
  role ? (staffRoleLabels[role as keyof typeof staffRoleLabels] ?? role) : null;

/** A staff member's name, "Dr." first for a doctor. */
const staffName = (person: { name: string; role: string | null }) =>
  person.role === "doctor" && person.name ? `Dr. ${person.name}` : person.name;

/** Who a chat is with: the patient sees the person or the unit, staff see the patient. */
export function chatTitle(chat: Conversation, side: Side) {
  if (side === "staff") return chat.patient?.name ?? "Patient";
  if (chat.unit || !chat.staff) return chat.facility?.name ?? "Care team";
  return staffName(chat.staff) || chat.facility?.name || "Care team";
}

/** The line under it: "Doctor · ABC Hospital", "Everyone at this unit · ABC Pharmacy", "HIN …". */
export function chatSubtitle(chat: Conversation, side: Side) {
  if (side === "staff") {
    return [
      chat.patient ? `HIN ${chat.patient.hin}` : null,
      chat.unit ? `${chat.facility?.name ?? "Unit"} inbox` : "Direct",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (chat.unit || !chat.staff) {
    const group = chat.group && chat.group.id !== chat.facility?.id ? chat.group.name : null;
    return ["Anyone at this unit", group].filter(Boolean).join(" · ");
  }
  return [chat.staff.specialization ?? roleWord(chat.staff.role), chat.facility?.name]
    .filter(Boolean)
    .join(" · ");
}

/** Unread messages across every chat: the heading and the sidebar badge. */
export const unreadCount = (chats: Conversation[]) =>
  chats.reduce((sum, chat) => sum + chat.unread, 0);

/** The facilities the chats are with (a unit counts as its hospital), for the chips. */
export const chatGroups = (chats: Conversation[]) => [
  ...new Set(chats.flatMap((chat) => (chat.group ? [chat.group.name] : []))),
];

/** Chats whose title (or a patient's HIN) holds `search`, at `group` (or anywhere when null). */
export function filterChats(
  chats: Conversation[],
  side: Side,
  { search, group }: { search: string; group: string | null },
) {
  const needle = search.trim().toLowerCase();
  return chats.filter(
    (chat) =>
      (!group || chat.group?.name === group) &&
      (!needle ||
        chatTitle(chat, side).toLowerCase().includes(needle) ||
        (side === "staff" && !!chat.patient?.hin.includes(needle))),
  );
}

/** A list row's preview: the last message, "This message was deleted", or "No messages yet". */
export function lastLine(chat: Conversation) {
  const last = chat.lastMessage;
  if (!last) return "No messages yet";
  if (last.deleted) return "This message was deleted";
  return last.mine ? `You: ${last.body}` : last.body;
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
const DAY = 86_400_000;

/** How many calendar days `date` is before `now` (0 today, 1 yesterday). */
function daysBefore(date: Date, now: Date) {
  return Math.round((startOfDay(now) - startOfDay(date)) / DAY);
}

/** When a chat's last message came, for its row: "now", "25m", "2hr", "Yesterday", "12 Oct". */
export function chatTime(at: string, now = new Date()) {
  const date = new Date(at);
  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60_000));
  const days = daysBefore(date, now);
  if (days === 0 && minutes < 1) return "now";
  if (days === 0 && minutes < 60) return `${minutes}m`;
  if (days === 0) return `${Math.floor(minutes / 60)}hr`;
  if (days === 1) return "Yesterday";
  return formatDayMonth(date);
}

/** A day's label in a chat: "Today", "Yesterday", "12 Oct". */
function dayLabel(at: string, now = new Date()) {
  const date = new Date(at);
  const days = daysBefore(date, now);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return formatDayMonth(date);
}

/** Anything with a time, oldest first, grouped by the day it was sent. */
export function byDay<T extends { at: string }>(items: T[], now = new Date()) {
  const groups: { label: string; items: T[] }[] = [];
  for (const item of [...items].sort((a, b) => compareTimes(a.at, b.at))) {
    const label = dayLabel(item.at, now);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/**
 * Which side of the thread a message sits on: "ours" on the right (what this screen's side sent:
 * the patient, a guardian or proxy on the patient's screen; any staff member on the staff's),
 * "theirs" on the left.
 */
export function messageSide(message: ChatMessage, side: Side) {
  if (message.mine) return "ours";
  const fromPatientSide = message.sender.patientSide;
  return (side === "patient") === fromPatientSide ? "ours" : "theirs";
}

/**
 * Who typed it, when the screen should say: someone other than you on your side (a colleague in
 * a unit inbox, the other guardian), anyone on a unit's side, and a guardian or proxy typing for
 * the patient ("Ada Obi, for the patient"). Null when it's plain who sent it.
 */
export function senderLine(message: ChatMessage, chat: Conversation, side: Side) {
  const { sender } = message;
  if (message.mine) return null;
  if (sender.patientSide) {
    if (!sender.forPatient && side === "staff") return null;
    return sender.forPatient ? `${sender.name ?? "Someone"}, for the patient` : sender.name;
  }
  if (side === "patient" && !chat.unit) return null;
  return (
    [
      sender.role === "doctor" && sender.name ? `Dr. ${sender.name}` : sender.name,
      roleWord(sender.role),
    ]
      .filter(Boolean)
      .join(" · ") || null
  );
}

/**
 * The line under a message: "9:40 AM", and for your own "You · 9:40 AM" ("You, for the patient"
 * when typing for them), with "· Read" once staff have read the patient side's.
 */
export function messageMeta(message: ChatMessage, side: Side) {
  const time = formatTime(new Date(message.at));
  if (!message.mine) return time;
  const you = message.sender.forPatient && side === "patient" ? "You, for the patient" : "You";
  return [you, time, side === "patient" && message.readByStaff ? "Read" : null]
    .filter(Boolean)
    .join(" · ");
}

/** A role's word for the picker's chips: "Pharmacist", "Lab Scientist". */
export const roleLabel = (role: string) => roleWord(role) ?? role;
