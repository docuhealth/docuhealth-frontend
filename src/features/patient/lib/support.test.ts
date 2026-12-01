import { describe, expect, it } from "vitest";
import type { SupportReport } from "@/features/patient/api/pending-support";
import type { VisitSummary } from "@/features/patient/api/schemas";
import {
  deviceLine,
  reportableRecords,
  reportRows,
  reportStatus,
  reportSteps,
  reportTitle,
} from "@/features/patient/lib/support";

const base: SupportReport = {
  id: "sp-1",
  reference: "SP-10417",
  kind: "message",
  title: "Payment not showing",
  sentAt: "2026-11-02T09:14:00",
  topic: "Bills & payments",
  record: null,
  facility: null,
  problem: null,
  who: null,
  when: null,
  message: "I paid but it still shows as owed.",
  attachments: ["receipt.pdf"],
  device: null,
  notes: [],
  forwardedAt: "2026-11-02T09:20:00",
  reviewedAt: null,
  resolvedAt: null,
};

describe("reportTitle", () => {
  const fields = { topic: null, recordName: null, facility: null, problem: null, who: null };
  it("names a report by what's wrong", () => {
    const record = { ...fields, kind: "incorrect" as const, recordName: "Lipid profile" };
    expect(reportTitle({ ...record, problem: "Wrong date" })).toBe("Wrong date on Lipid profile");
    expect(reportTitle({ ...record, problem: "It’s not mine" })).toBe("Lipid profile isn’t mine");
    expect(reportTitle({ ...record, problem: "Other" })).toBe("Problem with Lipid profile");
    expect(reportTitle({ ...fields, kind: "access", who: "Dr. John Doe" })).toBe(
      "Unknown access by Dr. John Doe",
    );
    expect(reportTitle({ ...fields, kind: "access", facility: "LUTH" })).toBe(
      "Unknown access at LUTH",
    );
    expect(reportTitle({ ...fields, kind: "problem", topic: "Sign in" })).toBe(
      "Problem with Sign in",
    );
    expect(reportTitle({ ...fields, kind: "message", topic: "Sharing" })).toBe(
      "Question about Sharing",
    );
  });
});

describe("reportStatus", () => {
  it("is resolved, in progress for a message, or in review for a report", () => {
    expect(reportStatus(base)).toEqual({ label: "In progress", tone: "brand" });
    expect(reportStatus({ ...base, kind: "incorrect" })).toEqual({
      label: "In review",
      tone: "warning",
    });
    expect(reportStatus({ ...base, resolvedAt: "2026-11-03T10:00:00" }).label).toBe("Resolved");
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

  it("sends a wrong record to its facility to check", () => {
    const steps = reportSteps({ ...base, kind: "incorrect", facility: "ABC Hospital" });
    expect(steps.map((step) => step.label)).toEqual([
      "Report sent",
      "Sent to ABC Hospital",
      "Facility is checking your record",
      "Resolved",
    ]);
    expect(steps.map((step) => step.state)).toEqual(["done", "done", "current", "pending"]);
  });

  it("ticks every step once resolved, keeping the checking hint", () => {
    const steps = reportSteps({
      ...base,
      kind: "access",
      reviewedAt: "2026-11-05T10:00:00",
      resolvedAt: "2026-11-06T10:12:00",
    });
    expect(steps.every((step) => step.state === "done")).toBe(true);
    expect(steps[1]?.label).toBe("Sent to DocuHealth Privacy team");
    expect(steps[2]).toMatchObject({
      label: "Access checked",
      detail: "Usually takes up to 5 working days",
    });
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
    expect(reportRows({ ...base, kind: "access", attachments: [] }).map(([l]) => l)).toEqual([
      "Who",
      "Facility",
      "When",
      "Your message",
    ]);
    expect(reportRows({ ...base, kind: "incorrect", attachments: [] }).map(([l]) => l)).toEqual([
      "Record",
      "Facility",
      "Problem",
      "Your message",
    ]);
  });
});

describe("reportableRecords", () => {
  it("lists each visit's results, imaging and prescriptions, newest visit first", () => {
    const visit = {
      id: "1",
      at: "2026-10-12T10:00:00Z",
      complaint: "Check-up",
      diagnosis: null,
      facility: "ABC Hospital",
      clinician: null,
      vitals: [],
      labTests: [{ name: "Lipid profile", status: null }],
      scans: [],
      drugs: [{ name: "Amlodipine 5mg", status: null }],
      note: null,
    } as unknown as VisitSummary;
    const older = { ...visit, id: "2", at: "2026-08-01T10:00:00Z", labTests: [], drugs: [] };
    expect(reportableRecords([older, visit]).map((r) => `${r.kind}: ${r.name}`)).toEqual([
      "Lab result: Lipid profile",
      "Prescription: Amlodipine 5mg",
      "Visit: Check-up",
      "Visit: Check-up",
    ]);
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
