import type { TicketStatus, TicketUrgency } from "@/lib/facility-tickets";

/** The statuses as the desk says them: nobody has picked up a new one. */
export const deskStatusLabels = {
  submitted: "New",
  in_progress: "In progress",
  resolved: "Resolved",
} as const satisfies Record<TicketStatus, string>;

/** Each priority's color. */
export const priorityColors = {
  high: "text-error-500",
  medium: "text-warning-500",
  low: "text-success-500",
} as const satisfies Record<TicketUrgency, string>;

const monthAndYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

/** This month and the five before it, newest first: { "2026-09": "Sept 2026", … }. */
export function recentMonths(now: Date) {
  return Object.fromEntries(
    Array.from({ length: 6 }, (_, back) => {
      const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
      return [key, monthAndYear.format(month)];
    }),
  );
}
