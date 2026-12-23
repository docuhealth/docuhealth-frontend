import { describe, expect, it } from "vitest";
import { currentReport } from "@/lib/scan-report";

const report = (status: string, created_at: string) => ({ status, created_at });

describe("currentReport", () => {
  it("is the approved report, even when a second upload is still pending", () => {
    const approved = report("approved", "2026-12-22T08:47:03+01:00");
    const pending = report("pending", "2026-12-22T08:48:23+01:00");
    expect(currentReport([approved, pending])).toBe(approved);
    expect(currentReport([pending, approved])).toBe(approved);
  });

  it("is the newest when none is approved", () => {
    const sentBack = report("rejected", "2026-12-22T08:47:03+01:00");
    const redone = report("pending", "2026-12-22T08:48:23+01:00");
    expect(currentReport([sentBack, redone])).toBe(redone);
    expect(currentReport([])).toBeUndefined();
  });
});
