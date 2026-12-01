import type {
  NotificationCategory,
  PatientNotification,
} from "@/features/patient/api/pending-notifications";
import { formatDay, formatDayMonth } from "@/lib/format";

/** The popover's filter chips, in order. */
export const notificationFilters: { value: NotificationCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "clinical", label: "Clinical" },
  { value: "appointments", label: "Appointments" },
  { value: "financial", label: "Financial" },
  { value: "security", label: "Security" },
];

/** How many the popover shows before "View all". */
export const NOTIFICATIONS_SHOWN = 5;

const startOfDay = (date: Date) => {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
};

/** How long ago, as the rows show it: "15 min", "1 hr", and from yesterday on "12 Oct". */
export function notificationTime(at: string, now = new Date()) {
  const date = new Date(at);
  const minutes = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60_000));
  if (startOfDay(date) === startOfDay(now)) {
    if (minutes < 1) return "now";
    if (minutes < 60) return `${minutes} min`;
    return `${Math.floor(minutes / 60)} hr`;
  }
  return formatDayMonth(date);
}

/** The notifications in day groups, newest first: "Today", "Yesterday", then the date. */
export function groupNotifications(items: PatientNotification[], now = new Date()) {
  const today = startOfDay(now);
  const before = new Date(now);
  before.setDate(now.getDate() - 1);
  const yesterday = startOfDay(before);
  const groups: { label: string; items: PatientNotification[] }[] = [];
  const sorted = [...items].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  for (const item of sorted) {
    const day = startOfDay(new Date(item.at));
    const label =
      day === today ? "Today" : day === yesterday ? "Yesterday" : formatDay(new Date(item.at));
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

/** How many haven't been read, for the bell's dot. */
export const unreadCount = (items: PatientNotification[]) =>
  items.filter((item) => !item.read).length;
