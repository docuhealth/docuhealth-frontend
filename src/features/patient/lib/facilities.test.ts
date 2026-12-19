import { describe, expect, it } from "vitest";
import type { Appointment, CheckIn, VisitSummary } from "@/features/patient/api/schemas";
import type { MyFacility } from "@/features/patient/api/records";
import type { DrugRecord } from "@/features/patient/api/schemas";
import {
  facilityDoctors,
  facilityHeaderLine,
  facilityInitials,
  facilityRecords,
  facilityViews,
  groupRecords,
  isFacilityRecordKind,
  recordDate,
  recordSummary,
  searchRecords,
} from "@/features/patient/lib/facilities";
import type { LabTest } from "@/features/patient/lib/results";
import type { ScanView } from "@/features/patient/lib/scans";

const now = new Date("2026-10-25T12:00:00");

const visit = (id: string, at: string, facility: string, orders = 0): VisitSummary => ({
  id,
  at,
  complaint: null,
  diagnosis: null,
  facility,
  clinician: null,
  vitals: null,
  labTests: Array.from({ length: orders }, (_, index) => ({ name: `Test ${index}`, status: null })),
  scans: [],
  drugs: [],
  note: null,
});

const checkIn = (at: string, facility: string): CheckIn => ({
  id: at,
  at,
  facility,
  open: false,
  closedAt: null,
});

const booking: Appointment = {
  id: "a1",
  status: "confirmed",
  at: "2026-11-02T10:00:00",
  type: null,
  note: null,
  cancellationReason: null,
  rescheduleReason: null,
  lastVisited: null,
  clinician: null,
  facility: "Reddington Hospital",
  facilityId: "hosp-red",
  facilityType: "hospital",
};

const mine = (
  id: string,
  name: string,
  lastVisit: string | null,
  records: number,
  location: string | null = null,
): MyFacility => ({ id, name, type: "hospital", location, lastVisit, records });

describe("facilityViews", () => {
  it("lists the API's facilities in its order, then hospitals only booked with", () => {
    const views = facilityViews(
      [
        mine("hosp-luth", "LUTH", "2026-10-20T09:00:00", 1, "Idi-Araba, Lagos"),
        mine("hosp-abc", "ABC Hospital", "2026-10-12T10:00:00", 4),
      ],
      [
        visit("2", "2026-10-12T10:00:00", "ABC Hospital", 2),
        visit("1", "2025-01-10T10:00:00", "ABC Hospital"),
        visit("3", "2026-08-20T10:00:00", "LUTH"),
      ],
      [booking],
      [checkIn("2026-10-20T09:00:00", "LUTH")],
      [
        {
          id: "hosp-red",
          type: "hospital",
          name: "Reddington Hospital",
          phone: null,
          area: "Victoria Island",
          location: "Victoria Island, Lagos",
          address: "12 Idowu Martins Street, Victoria Island, Lagos",
          photoUrl: null,
        },
      ],
      now,
    );
    expect(views).toEqual([
      {
        id: "hosp-luth",
        name: "LUTH",
        hospitalId: "hosp-luth",
        location: "Idi-Araba, Lagos",
        photoUrl: null,
        lastVisit: "2026-10-20T09:00:00",
        firstVisit: "2026-08-20T10:00:00",
        records: 1,
      },
      {
        id: "hosp-abc",
        name: "ABC Hospital",
        hospitalId: "hosp-abc",
        location: null,
        photoUrl: null,
        lastVisit: "2026-10-12T10:00:00",
        firstVisit: "2025-01-10T10:00:00",
        records: 4,
      },
      // Only booked: no visit yet, and keyed by the hospital's sqid.
      {
        id: "hosp-red",
        name: "Reddington Hospital",
        hospitalId: "hosp-red",
        // Where the bookable hospital is.
        location: "Victoria Island, Lagos",
        photoUrl: null,
        lastVisit: null,
        firstVisit: null,
        records: 0,
      },
    ]);
  });

  it("is empty with nowhere on record", () => {
    expect(facilityViews([], [], [], [], [], now)).toEqual([]);
  });
});

describe("facilityInitials", () => {
  it("takes the first and last words' letters, or a one-word name's first two", () => {
    expect(facilityInitials("ABC Hospital")).toBe("AH");
    expect(facilityInitials("LUTH")).toBe("LU");
  });
});

const okafor = { name: "Dr. Adaeze Okafor", specialty: "Cardiology" };
const bello = { name: "Dr. Tunde Bello", specialty: null };

const seenBy = (base: VisitSummary, clinician: VisitSummary["clinician"], fields = {}) => ({
  ...base,
  clinician,
  ...fields,
});

const test = (id: string, at: string, facility: string, isNew = false) =>
  ({
    id,
    name: `Test ${id}`,
    at,
    facility,
    orderedBy: "Dr. Adaeze Okafor",
    report: null,
    isNew,
  }) as unknown as LabTest;

const scan = (id: string, at: string, facility: string) =>
  ({
    id,
    name: `Scan ${id}`,
    scannedAt: at,
    facility,
    orderedBy: null,
    report: null,
    isNew: false,
  }) as unknown as ScanView;

const amlodipine = { name: "Amlodipine 10 mg", how: "Tablet · Oral · Once daily" } as DrugRecord;

describe("facilityRecords", () => {
  const visits = [
    seenBy(visit("2", "2026-10-12T10:00:00", "ABC Hospital"), okafor, {
      diagnosis: "High blood pressure",
      drugs: [{ name: "Amlodipine 10 mg", status: null }],
    }),
    seenBy(visit("1", "2026-08-03T10:00:00", "ABC Hospital"), bello, { note: "Rest." }),
    seenBy(visit("3", "2026-10-01T10:00:00", "LUTH"), bello, { diagnosis: "Malaria" }),
  ];
  const records = facilityRecords("ABC Hospital", {
    visits,
    tests: [
      test("a", "2026-10-25T09:00:00", "ABC Hospital", true),
      test("b", "2026-10-01T09:00:00", "LUTH"),
    ],
    scans: [scan("s", "2026-06-20T09:00:00", "ABC Hospital")],
    drugs: [amlodipine],
    documents: [
      {
        id: "ref",
        title: "Referral letter",
        kind: "Referral",
        at: "2026-10-12T11:00:00",
        by: "Dr. Adaeze Okafor",
      },
    ],
  });

  it("keeps only that facility's records, each opening its page", () => {
    expect(records["lab-results"]).toEqual([
      {
        id: "a",
        title: "Test a",
        caption: "Dr. Adaeze Okafor",
        at: "2026-10-25T09:00:00",
        isNew: true,
        opens: { page: "result", id: "a" },
      },
    ]);
    expect(records.imaging.map((record) => record.opens)).toEqual([{ page: "scan", id: "s" }]);
  });

  it("lists the medicines prescribed there with how often, and who prescribed them", () => {
    expect(records.prescriptions).toEqual([
      {
        id: "2-rx-0",
        title: "Amlodipine 10 mg",
        caption: "Once daily · Dr. Adaeze Okafor",
        at: "2026-10-12T10:00:00",
        isNew: false,
        opens: { page: "visit", id: "2" },
      },
    ]);
  });

  it("lists visit notes and other documents, newest first", () => {
    expect(records.notes.map((record) => [record.title, record.caption])).toEqual([
      ["Referral letter", "Referral · Dr. Adaeze Okafor"],
      ["Cardiology visit note", "Visit note · Dr. Adaeze Okafor"],
      ["Visit note", "Visit note · Dr. Tunde Bello"],
    ]);
    expect(records.notes[0]?.opens).toBeNull();
  });

  it("sums up a kind: how many, how many are new, and the latest", () => {
    expect(recordSummary(records["lab-results"])).toEqual({
      count: 1,
      newCount: 1,
      latest: "2026-10-25T09:00:00",
    });
    expect(recordSummary([])).toEqual({ count: 0, newCount: 0, latest: null });
  });

  it("groups this month's records apart from older ones, and searches them", () => {
    expect(
      groupRecords(records.notes, "Earlier", now).map((group) => [
        group.label,
        group.records.length,
      ]),
    ).toEqual([
      ["October", 2],
      ["Earlier", 1],
    ]);
    expect(groupRecords(records.imaging, "Older", now).map((group) => group.label)).toEqual([
      "Older",
    ]);
    expect(searchRecords(records.notes, "bello").map((record) => record.title)).toEqual([
      "Visit note",
    ]);
    expect(searchRecords(records.notes, "  ")).toHaveLength(3);
  });
});

describe("facilityDoctors", () => {
  it("lists each clinician once, the most recently seen first", () => {
    const visits = [
      seenBy(visit("3", "2026-10-12T10:00:00", "ABC Hospital"), okafor),
      seenBy(visit("2", "2026-08-03T10:00:00", "ABC Hospital"), bello),
      seenBy(visit("1", "2026-01-03T10:00:00", "ABC Hospital"), okafor),
      seenBy(visit("4", "2026-10-20T10:00:00", "LUTH"), bello),
    ];
    expect(facilityDoctors(visits, "ABC Hospital", now)).toEqual([
      { name: "Dr. Adaeze Okafor", specialty: "Cardiology", lastSeen: "2026-10-12T10:00:00" },
      { name: "Dr. Tunde Bello", specialty: null, lastSeen: "2026-08-03T10:00:00" },
    ]);
  });
});

describe("facility lines", () => {
  it("says where a facility is and since when", () => {
    const [view] = facilityViews(
      [mine("hosp-abc", "ABC Hospital", "2025-03-10T10:00:00", 1, "Ikeja, Lagos")],
      [visit("1", "2025-03-10T10:00:00", "ABC Hospital")],
      [],
      [],
      [],
      now,
    );
    expect(view && facilityHeaderLine(view)).toBe("Ikeja, Lagos · Linked since Mar 2025");
  });

  it("dates a row Today or by day and month", () => {
    expect(recordDate("2026-10-25T08:00:00", now)).toBe("Today");
    expect(recordDate("2026-10-12T08:00:00", now)).toBe("12 Oct");
  });

  it("knows the kinds of record", () => {
    expect(isFacilityRecordKind("imaging")).toBe(true);
    expect(isFacilityRecordKind("bills")).toBe(false);
  });
});
