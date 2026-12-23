import { z } from "zod";

/** The span a dashboard's numbers cover, picked with `PeriodSelect`. */
export const periodLabels = { today: "Today", week: "This Week", month: "This Month" } as const;
export type Period = keyof typeof periodLabels;
export const periodSchema = z.enum(Object.keys(periodLabels) as [Period, ...Period[]]);

/** A period in a stat card's label, e.g. "Added this month". */
export const thisPeriodLabels = {
  today: "today",
  week: "this week",
  month: "this month",
} as const satisfies Record<Period, string>;

/** The period before, for a change, e.g. "+3 vs last month". */
export const previousPeriodLabels = {
  today: "yesterday",
  week: "last week",
  month: "last month",
} as const satisfies Record<Period, string>;

/** Lagos is UTC+1 all year (no daylight saving). */
const LAGOS_OFFSET_MS = 60 * 60_000;

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The Lagos days `period` covers up to `now`, as the API's `start_date`/`end_date` (YYYY-MM-DD,
 * both included): today; this week from Monday; this month from the 1st.
 */
export function periodDates(period: Period, now = new Date()) {
  // A Date whose UTC fields read as Lagos's wall clock.
  const today = new Date(now.getTime() + LAGOS_OFFSET_MS);
  const start = new Date(today);
  if (period === "week") start.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
  if (period === "month") start.setUTCDate(1);
  return { start_date: isoDay(start), end_date: isoDay(today) };
}
