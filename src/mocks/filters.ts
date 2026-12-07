import { HttpResponse } from "msw";

// List filters as the API reads them since the 4 Dec batch, shared by the lab, radiology and
// pharmacy mocks: a bad value is a 400 `{"<field>": ["…"]}`, not ignored.

const refused = (field: string, message: string) =>
  HttpResponse.json({ [field]: [message] }, { status: 400 });

/**
 * `status=a,b`: the statuses asked for (`null` when there's no filter), or a 400 for an unknown
 * one or a space in the list.
 */
export function statusesOf<TStatus extends string>(
  value: string | null,
  allowed: readonly TStatus[],
): { list: TStatus[] | null } | { error: Response } {
  if (!value) return { list: null };
  const list = value.split(",");
  const wrong = list.find((status) => !allowed.includes(status as TStatus));
  if (wrong !== undefined) {
    return {
      error: refused(
        "status",
        `Select a valid choice. ${wrong} is not one of the available choices.`,
      ),
    };
  }
  return { list: list as TStatus[] };
}

/** The Lagos day (YYYY-MM-DD) of an API time; Lagos is UTC+1 all year. */
const lagosDay = (at: string) =>
  new Date(new Date(at).getTime() + 60 * 60_000).toISOString().slice(0, 10);

/**
 * `start_date`/`end_date` (Lagos days, both included): whether a time falls in them, or a 400
 * for a badly written date.
 */
export function datesOf(
  params: URLSearchParams,
): { includes: (at: string) => boolean } | { error: Response } {
  const start = params.get("start_date");
  const end = params.get("end_date");
  for (const [field, value] of [
    ["start_date", start],
    ["end_date", end],
  ] as const) {
    if (value !== null && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return {
        error: refused(
          field,
          "Date has wrong format. Use one of these formats instead: YYYY-MM-DD.",
        ),
      };
    }
  }
  return {
    includes: (at) => (!start || lagosDay(at) >= start) && (!end || lagosDay(at) <= end),
  };
}
