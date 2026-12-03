/**
 * Sorts two API times by the moment they mean, oldest first. The API sends Lagos times
 * (`…T09:30:00+01:00`) while the app makes UTC ones (`…T08:45:00Z`), so comparing them as text
 * puts them in the wrong order. Date-only values (`2026-12-03`) work too. A missing or unreadable
 * time sorts first; swap the arguments for newest first.
 */
export function compareTimes(a: string | null | undefined, b: string | null | undefined) {
  return timeOf(a) - timeOf(b);
}

function timeOf(value: string | null | undefined) {
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}
