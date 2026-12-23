import { describe, expect, it } from "vitest";
import type { SupportReport } from "@/features/patient/api/pending-support";
import {
  deviceLine,
  reportRows,
  reportSteps,
  reportSummary,
  reportTitle,
} from "@/features/patient/lib/support";

const base: SupportReport = {
  id: "sp-1",
  reference: "SP-10417",
  kind: "message",
  title: "Payment not showing",
  sentAt: "2026-11-02T09:14:00",
  topic: "Bills & payments",
  message: "I paid but it still shows as owed.",
  attachments: ["receipt.pdf"],
  device: null,
  notes: [],
  forwardedAt: "2026-11-02T09:20:00",
  reviewedAt: null,
  resolvedAt: null,
};

describe("reportTitle", () => {
  it("names a message or an app problem by what it's about", () => {
    expect(reportTitle({ kind: "problem", topic: "Sign in" })).toBe("Problem with Sign in");
    expect(reportTitle({ kind: "problem", topic: "Other" })).toBe("Problem with the app");
    expect(reportTitle({ kind: "message", topic: "Sharing" })).toBe("Question about Sharing");
  });
});

describe("reportSummary", () => {
  it("is resolved, in progress for a message, or in review for an app problem", () => {
    expect(reportSummary(base).status).toEqual({ label: "In progress", tone: "brand" });
    expect(reportSummary({ ...base, kind: "problem" }).status).toEqual({
      label: "In review",
      tone: "warning",
    });
    expect(reportSummary({ ...base, resolvedAt: "2026-11-03T10:00:00" })).toMatchObject({
      status: { label: "Resolved" },
      open: false,
    });
  });
});

describe("reportSteps", () => {
  it("keeps support's step current until they reply", () => {
    const steps = reportSteps(base);
    expect(steps.map((step) => step.state)).toEqual(["done", "current", "pending", "pending"]);
    expect(steps[0]).toMatchObject({ label: "Report sent", detail: "2 Nov, 9:14 AM" });
    expect(steps[2]).toMatchObject({
      label: "Replied",
      detail: "We’ll notify you when they reply",
    });
  });

  it("ticks every step once resolved", () => {
    const steps = reportSteps({
      ...base,
      reviewedAt: "2026-11-05T10:00:00",
      resolvedAt: "2026-11-06T10:12:00",
    });
    expect(steps.every((step) => step.state === "done")).toBe(true);
    expect(steps[3]?.detail).toBe("6 Nov, 10:12 AM");
  });
});

describe("reportRows", () => {
  it("shows what the patient told us, by kind", () => {
    expect(reportRows(base).map(([label]) => label)).toEqual([
      "Record",
      "Attachment",
      "Your message",
    ]);
    expect(
      reportRows({ ...base, kind: "problem", device: "Chrome · Windows" }).map(([label]) => label),
    ).toEqual(["Where", "Device", "Screenshots", "Your message"]);
  });
});

describe("deviceLine", () => {
  it("reads the browser and system from a user agent", () => {
    expect(
      deviceLine(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("Safari · iPhone · iOS 26.1");
    expect(
      deviceLine(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe("Chrome · Android 15");
    expect(deviceLine("curl/8")).toBe("Unknown device");
  });
});
