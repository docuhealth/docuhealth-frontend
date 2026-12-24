import { describe, expect, it } from "vitest";
import type { ScanReport } from "@/features/patient/api/pending";
import type { ScanItem } from "@/features/patient/api/results";
import {
  dayLabel,
  groupByDay,
  progressSteps,
  scanRowDetail,
  scanTag,
  scanViews,
} from "@/features/patient/lib/scans";
import type { PrivateFile } from "@/lib/private-files";

const now = new Date("2026-11-25T15:00:00");

const files: PrivateFile[] = ["left.png", "right.png"].map((name, index) => ({
  id: `file-${index}`,
  name,
  kind: "images",
  url: `https://files.example/${name}`,
}));

/** A scan as `api/results.ts` reads it; `reportedAt` gives it an approved report. */
const scan = (
  id: string,
  times: { ordered: string; captured?: string; reported?: string },
  fields: Partial<ScanItem> = {},
): ScanItem => ({
  id,
  name: `Scan ${id}`,
  unit: { id: "rad-abc", name: "ABC Radiology" },
  orderedAt: times.ordered,
  step: times.reported ? "result_ready" : times.captured ? "image_collected" : "ordered",
  steps: [
    { step: "ordered", at: times.ordered },
    { step: "received", at: null },
    { step: "image_collected", at: times.captured ?? null },
    { step: "result_ready", at: times.reported ?? null },
  ],
  rejection: null,
  report: times.reported
    ? {
        findings: "Clear.",
        impression: "Clear.",
        recommendation: "None.",
        reportedBy: "Dr. Tunde Bello, Radiologist",
        reportedAt: times.reported,
        files,
      }
    : null,
  ...fields,
});

/** The pending record: the body part and the scan's type. */
const record = (scanId: string, fields: Partial<ScanReport> = {}): ScanReport => ({
  scanId,
  stage: "ready",
  scannedAt: "2026-11-20T09:00:00",
  capturedAt: null,
  bodyPart: "Chest",
  type: "X-ray",
  reportedBy: null,
  reportedAt: null,
  impression: null,
  findings: null,
  ...fields,
});

describe("scanViews", () => {
  it("works out each scan's state, newness and tag, newest first", () => {
    const views = scanViews(
      [
        scan("old", { ordered: "2026-01-01T10:00:00", reported: "2026-01-02T10:00:00" }),
        scan("recent", {
          ordered: "2026-11-20T08:00:00",
          captured: "2026-11-20T09:00:00",
          reported: "2026-11-21T11:00:00",
        }),
        scan("today", { ordered: "2026-11-25T09:00:00", captured: "2026-11-25T09:20:00" }),
        scan(
          "refused",
          { ordered: "2026-11-24T09:00:00" },
          { step: "not_done", rejection: "Machine down." },
        ),
      ],
      [record("recent")],
      now,
    );
    expect(views.map((view) => [view.id, scanTag(view).label])).toEqual([
      ["today", "Awaiting report"],
      ["refused", "Not done"],
      ["recent", "New"],
      ["old", "Final"],
    ]);
    const recent = views[2];
    expect(recent?.images).toHaveLength(2);
    expect(recent?.report).toMatchObject({
      type: "X-ray",
      reportedBy: "Dr. Tunde Bello, Radiologist",
    });
    expect(recent?.recommendation).toBe("None.");
  });

  it("shows a scan with a report as ready, whatever its step says", () => {
    const [view] = scanViews(
      [
        scan(
          "a",
          { ordered: "2026-11-20T09:00:00", reported: "2026-11-21T09:00:00" },
          { step: "image_collected" },
        ),
      ],
      [],
      now,
    );
    expect(view?.state).toBe("ready");
  });

  it("stops calling a report new after two weeks", () => {
    const [view] = scanViews(
      [scan("a", { ordered: "2026-10-01T09:00:00", reported: "2026-10-02T09:00:00" })],
      [],
      now,
    );
    expect(view?.isNew).toBe(false);
  });
});

describe("groupByDay and scanRowDetail", () => {
  it("groups by day and says the time, images, other files or report only", () => {
    const views = scanViews(
      [
        scan("today", { ordered: "2026-11-25T09:00:00", captured: "2026-11-25T09:20:00" }),
        scan("x", {
          ordered: "2026-10-25T08:00:00",
          captured: "2026-10-25T09:00:00",
          reported: "2026-10-26T09:00:00",
        }),
        scan(
          "y",
          { ordered: "2026-07-02T08:00:00", captured: "2026-07-02T09:00:00" },
          {
            report: {
              findings: "Clear.",
              impression: "Clear.",
              recommendation: null,
              reportedBy: null,
              reportedAt: "2026-07-03T09:00:00",
              files: [],
            },
          },
        ),
        scan(
          "z",
          { ordered: "2026-06-02T08:00:00", captured: "2026-06-02T09:00:00" },
          {
            report: {
              findings: "Clear.",
              impression: "Clear.",
              recommendation: null,
              reportedBy: null,
              reportedAt: "2026-06-03T09:00:00",
              files: [{ id: "file-0", name: "Scan z · DICOM", kind: "file", url: null }],
            },
          },
        ),
      ],
      [record("x")],
      now,
    );
    expect(groupByDay(views, now).map((group) => group.label)).toEqual([
      "Today",
      "25 Oct, 2026",
      "2 Jul, 2026",
      "2 Jun, 2026",
    ]);
    expect(views.map((view) => scanRowDetail(view, now))).toEqual([
      "ABC Radiology · 9:20 AM",
      "ABC Radiology · 2 images",
      "ABC Radiology · Report only",
      "ABC Radiology · 1 file",
    ]);
  });

  it("labels yesterday", () => {
    expect(dayLabel(new Date("2026-11-24T08:00:00"), now)).toBe("Yesterday");
  });
});

describe("progressSteps", () => {
  it("counts a step passed without a time as done, then shows the report in progress", () => {
    const [view] = scanViews(
      [scan("a", { ordered: "2026-11-25T09:00:00", captured: "2026-11-25T09:20:00" })],
      [],
      now,
    );
    expect(view && progressSteps(view, now)).toEqual([
      { label: "Scan ordered", state: "done", detail: "Today, 9:00 AM" },
      { label: "Received by radiology", state: "done", detail: "" },
      { label: "Images captured", state: "done", detail: "Today, 9:20 AM" },
      { label: "Report ready", state: "current", detail: "Usually 2–3 working days" },
    ]);
  });

  it("knows only the order before anything else happens", () => {
    const [view] = scanViews([scan("a", { ordered: "2026-11-25T09:20:00" })], [], now);
    expect(view && progressSteps(view, now).map((step) => step.state)).toEqual([
      "done",
      "current",
      "pending",
      "pending",
    ]);
  });
});
