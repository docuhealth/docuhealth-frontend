import { describe, expect, it } from "vitest";
import { dispensedTrendSchema, orderCountsSchema } from "@/features/pharmacy/api/schemas";

describe("dispensedTrendSchema", () => {
  it("reads each period's start as the Lagos day it falls on", () => {
    expect(
      dispensedTrendSchema.parse([
        { date: "2026-12-03", count: 4 },
        // Lagos midnight on 1 Dec is still 30 Nov in UTC.
        { date: "2026-12-01T00:00:00+01:00", count: 9 },
      ]),
    ).toEqual([
      { date: "2026-12-03", count: 4 },
      { date: "2026-12-01", count: 9 },
    ]);
  });
});

describe("orderCountsSchema", () => {
  it("needs every status's count", () => {
    expect(orderCountsSchema.safeParse({ dispensed: 3, pending: 1, partial: 1 }).success).toBe(
      false,
    );
  });
});
