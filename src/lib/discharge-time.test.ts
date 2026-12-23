import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "@/env";
import { dischargeTimeOf, dischargeTimeRequest, dischargeTimeSchema } from "@/lib/discharge-time";

afterEach(() => {
  env.VITE_ENABLE_MOCKS = false;
  vi.useRealTimers();
});

const messages = (value: { date: string; time: string }) =>
  dischargeTimeSchema.safeParse(value).error?.issues.map(({ path, message }) => [path[0], message]);

describe("discharge time", () => {
  it("starts at the current date and time, which passes", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 23, 9, 5, 40) });
    const now = dischargeTimeOf(new Date());
    expect(now).toEqual({ date: "2026-12-23", time: "09:05" });
    expect(messages(now)).toBeUndefined();
  });

  it("needs both, and nothing in the future", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 23, 9, 5) });
    expect(messages({ date: "", time: "" })).toEqual([
      ["date", "Enter the date"],
      ["time", "Enter the time"],
    ]);
    expect(messages({ date: "2026-12-23", time: "09:06" })).toEqual([
      ["time", "This can’t be in the future"],
    ]);
    expect(messages({ date: "2026-12-24", time: "08:00" })).toEqual([
      ["date", "This can’t be in the future"],
    ]);
    expect(messages({ date: "2026-12-22", time: "23:00" })).toBeUndefined();
  });

  it("is only sent once the API takes it", () => {
    const at = { date: "2026-12-22", time: "23:00" };
    expect(dischargeTimeRequest(at)).toEqual({});
    env.VITE_ENABLE_MOCKS = true;
    expect(dischargeTimeRequest(at)).toEqual({
      discharge_date: new Date(2026, 11, 22, 23).toISOString(),
    });
  });
});
