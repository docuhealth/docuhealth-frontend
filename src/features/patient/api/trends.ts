import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { paginated, request } from "@/lib/api";
import { optionalText, text } from "@/lib/staff-profile";

// Trends (19 Dec handoff): one vital sign or one lab parameter over 1, 3 or 5 years, oldest
// first (`GET /api/records/trends/mine`). A lab parameter goes by its `parameter_sqid` in the test
// catalogue, found by name (`GET /api/lab/lab-tests?search=`); its plain `sqid` is only that
// test's own line for the parameter, and the trend answers 404 for it (PR 290). TODO(api): a list of the parameters the
// patient has results for, so the chips needn't be fixed names.

export type TrendRange = "1Y" | "3Y" | "5Y";

/** The vital signs a trend can be drawn for, as the API names them. */
export type TrendVital =
  "blood_pressure" | "weight" | "height" | "temp" | "heart_rate" | "resp_rate" | "spo2";

const finite = z.number().refine(Number.isFinite);

const facility = z
  .object({ name: text })
  .nullish()
  .catch(null)
  .transform((info) => info?.name ?? null);

/** A point: `value`, or for blood pressure `systolic` and `diastolic`. */
const pointSchema = z.union([
  z.object({ time: z.string(), systolic: finite, diastolic: finite }).transform((point) => ({
    at: point.time,
    values: [point.systolic, point.diastolic],
    value: `${point.systolic}/${point.diastolic}`,
    facility: null as string | null,
  })),
  z
    .object({ time: z.string(), value: finite, hospital_info: facility.optional() })
    .transform((point) => ({
      at: point.time,
      values: [point.value],
      value: String(point.value),
      facility: point.hospital_info ?? null,
    })),
]);

const trendSchema = z.object({
  unit: z.string(),
  range: z.string(),
  points: z.array(pointSchema.nullable().catch(null)),
});

export type TrendReading = z.output<typeof pointSchema>;

const trendKeys = {
  all: ["patient", "trends"] as const,
  of: (what: { metric: TrendVital } | { parameter: string }, range: TrendRange) =>
    [...trendKeys.all, what, range] as const,
  parameter: (search: string) => [...trendKeys.all, "parameter", search] as const,
};

/**
 * One vital sign's or lab parameter's readings over `range`, newest first, with its unit. A
 * reading that is missing or out of the limits a reading may be entered with is left out.
 */
export const trendQuery = (
  what: { metric: TrendVital } | { parameter: string },
  range: TrendRange = "5Y",
) =>
  queryOptions({
    queryKey: trendKeys.of(what, range),
    queryFn: () =>
      request(trendSchema, {
        url: "/api/records/trends/mine",
        params: { ...what, range },
        headers: actingHeaders(),
      }),
    select: (trend) => ({
      unit: trend.unit,
      points: trend.points.filter((point) => point !== null).toReversed(),
    }),
  });

const labTestSchema = z.object({
  name: text,
  parameters: z
    .array(
      z.object({
        parameter_sqid: z.string(),
        name: text,
        unit: optionalText,
        ref_low: z.number().nullish(),
        ref_high: z.number().nullish(),
      }),
    )
    .catch([]),
});

/**
 * A lab parameter in the test catalogue: the first test found by `search` with a parameter
 * called one of `names` (any case). Its id, unit and reference range; null when there's none.
 */
export const labParameterQuery = (search: string, names: string[]) =>
  queryOptions({
    queryKey: trendKeys.parameter(search),
    queryFn: () =>
      request(paginated(labTestSchema), {
        url: "/api/lab/lab-tests",
        params: { search, page: 1, size: 20 },
      }),
    select: (page) => {
      const parameter = page.items
        .flatMap((test) => test.parameters)
        .find((entry) => names.includes(entry.name.trim().toLowerCase()));
      if (!parameter) return null;
      return {
        id: parameter.parameter_sqid,
        unit: parameter.unit,
        band:
          parameter.ref_low != null && parameter.ref_high != null
            ? { low: parameter.ref_low, high: parameter.ref_high }
            : null,
      };
    },
    staleTime: Infinity,
  });
