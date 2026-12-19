import { describe, expect, it } from "vitest";
import { type TimelineItem, timelineItemSchema } from "@/features/patient/api/records";
import { groupByMonth, timelineEntries } from "@/features/patient/lib/timeline";

const now = new Date("2026-10-25T12:00:00");
const abc = { name: "ABC Hospital", sqid: "hosp-abc", type: "hospital" };
const okafor = { firstname: "Adaeze", lastname: "Okafor", role: "doctor" };

/** A timeline entry as `GET /api/records/timeline/mine` sends it, parsed. */
const item = (raw: Record<string, unknown>): TimelineItem =>
  timelineItemSchema.parse({ record: null, check_in: null, admission: null, ...raw });

const record = (
  sqid: string,
  type: string,
  at: string,
  data: Record<string, unknown>,
  openAs: { type: string; id: string } | null = null,
) =>
  item({
    type: "record",
    time: at,
    record: {
      sqid,
      record_type: type,
      created_at: at,
      hospital_info: abc,
      open_as: openAs,
      record: { sqid, created_at: at, ...data },
    },
  });

const items = [
  record(
    "lab-1",
    "lab_test_result",
    "2026-10-20T10:00:00",
    {
      parameters_info: [{ value: 11.2, parameter_info: { name: "Haemoglobin", unit: "g/dL" } }],
    },
    { type: "lab_result", id: "lab-item-1" },
  ),
  item({
    type: "check-in",
    time: "2026-09-25T09:00:00",
    check_in: {
      sqid: "checkin-1",
      status: "closed",
      hospital_info: abc,
      created_at: "2026-09-25T09:00:00",
      closed_at: "2026-09-25T13:00:00",
    },
  }),
  record(
    "soap-1",
    "soap_note",
    "2026-09-25T10:00:00",
    {
      chief_complaint: "Headache",
      primary_diagnosis: "Tension headache",
      staff_info: okafor,
    },
    { type: "soap_note", id: "soap-1" },
  ),
  record("vitals-1", "vital_signs", "2026-09-25T09:30:00", { systolic: 150, diastolic: 95 }),
  item({
    type: "admission",
    time: "2026-06-10T15:00:00",
    admission: {
      sqid: "adm-1",
      status: "discharged",
      hospital_info: abc,
      created_at: "2026-06-10T15:00:00",
      discharge_date: "2026-06-14T11:00:00",
      nights_stayed: 4,
    },
  }),
  record("x-1", "nursing_note", "2026-06-01T10:00:00", {}),
];

describe("timelineEntries", () => {
  const entries = timelineEntries(items, now);

  it("turns each record, check-in and admission into a row, skipping kinds it doesn't know", () => {
    expect(entries.map((entry) => [entry.kind, entry.title])).toEqual([
      ["result", "Lab result"],
      ["visit", "Visit"],
      ["note", "Headache"],
      ["vital", "Blood pressure 150/95 mmHg"],
      ["visit", "Admission"],
    ]);
  });

  it("writes a line for each, and opens a record with a read of its own by that read", () => {
    expect(entries[0]).toMatchObject({
      detail: "Haemoglobin 11.2 g/dL",
      isNew: true,
      to: "/patient/notifications/open",
      search: { type: "lab_result", id: "lab-item-1", notification: "" },
    });
    expect(entries[2]).toMatchObject({
      detail: "Tension headache",
      meta: "25 Sep 2026 · ABC Hospital · Dr. Adaeze Okafor",
    });
    expect(entries[3]).toMatchObject({ to: "/patient/health/vitals" });
    expect(entries[3]).not.toHaveProperty("search");
    expect(entries[1]).toMatchObject({
      to: "/patient/health/visits/check-ins/$checkInId",
      params: { checkInId: "checkin-1" },
    });
    expect(entries[4]).toMatchObject({
      detail: "4 nights",
      meta: "10–14 Jun 2026 · ABC Hospital",
      params: { admissionId: "adm-1" },
    });
  });

  it("groups by month", () => {
    expect(groupByMonth(entries).map((group) => [group.label, group.entries.length])).toEqual([
      ["October 2026", 1],
      ["September 2026", 3],
      ["June 2026", 1],
    ]);
  });

  it("is empty with nothing on record", () => {
    expect(timelineEntries([], now)).toEqual([]);
  });
});
