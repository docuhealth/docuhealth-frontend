import { compareTimes } from "@/lib/compare-times";

/**
 * The report that counts among a scan's uploads: the approved one, else the newest. The API keeps
 * every upload, and one sent twice stays `pending` beside the approved one, though it can no
 * longer be reviewed ("This scan already has an approved result").
 */
export function currentReport<T extends { status: string; created_at: string }>(
  reports: readonly T[],
): T | undefined {
  const newestFirst = [...reports].sort((a, b) => compareTimes(b.created_at, a.created_at));
  return newestFirst.find(({ status }) => status === "approved") ?? newestFirst[0];
}
