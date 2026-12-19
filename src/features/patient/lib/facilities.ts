import { type BookableHospital, hospitalOf } from "@/features/patient/api/appointments";
import type { FacilityDocument } from "@/features/patient/api/pending-facilities";
import type { MyFacility } from "@/features/patient/api/records";
import type {
  Appointment,
  CheckIn,
  DrugRecord,
  VisitSummary,
} from "@/features/patient/api/schemas";
import { type LabTest, slug } from "@/features/patient/lib/results";
import type { ScanView } from "@/features/patient/lib/scans";
import { drugNamed, frequencyOfDrug, hasSummary } from "@/features/patient/lib/visits";
import { formatDayMonth, initials } from "@/lib/format";
import { compareTimes } from "@/lib/compare-times";

// The Healthcare facilities screens: every facility the patient has been seen at or has records
// from (`GET /api/records/facilities/mine`), or booked with, with their last visit and how many
// records it holds, and one facility's page with its records by kind and the doctors seen there.
// A facility's photo comes from the bookable facilities (`GET /api/auth/facilities/public`).
// TODO(api): its hours and documents other than visit summaries from api/pending-facilities.ts.

export type FacilityView = {
  /** The page's URL key: the hospital's sqid when a booking gives it, else a slug of the name. */
  id: string;
  name: string;
  /** The hospital's sqid, which booking goes by, when known. */
  hospitalId: string | null;
  location: string | null;
  photoUrl: string | null;
  /** The latest visit or check-in there, if any has happened yet. */
  lastVisit: string | null;
  /** The first visit or check-in there: when its records were first linked to the patient. */
  firstVisit: string | null;
  /** Visit summaries there, and the lab tests, scans and prescriptions on them. */
  records: number;
};

/**
 * Each facility with its last visit and record count (`GET /api/records/facilities/mine`, in its
 * order: the most recent visit first), then hospitals only booked with so far. When the patient
 * first went comes from their visits and check-ins there; the photo, and the place when the API
 * has no address, from the bookable hospitals.
 */
export function facilityViews(
  mine: MyFacility[],
  visits: VisitSummary[],
  appointments: Appointment[],
  checkIns: CheckIn[],
  hospitals: BookableHospital[] = [],
  now = new Date(),
): FacilityView[] {
  const firstVisit = (name: string) =>
    [
      ...visits.filter((visit) => visit.facility === name).map((visit) => visit.at),
      ...checkIns.filter((checkIn) => checkIn.facility === name).map((checkIn) => checkIn.at),
    ]
      .filter((at) => new Date(at) <= now)
      .sort((x, y) => x.localeCompare(y))[0] ?? null;
  const known = mine.map((facility): FacilityView => {
    const hospital = hospitalOf(hospitals, { id: facility.id, name: facility.name });
    return {
      id: facility.id,
      name: facility.name,
      hospitalId: facility.type === "hospital" ? facility.id : null,
      location: facility.location ?? hospital?.location ?? null,
      photoUrl: hospital?.photoUrl ?? null,
      lastVisit: facility.lastVisit,
      firstVisit: firstVisit(facility.name),
      records: facility.records,
    };
  });
  const booked = appointments
    .filter(
      (appointment, index, all) =>
        appointment.facility &&
        !mine.some((facility) => facility.name === appointment.facility) &&
        all.findIndex((other) => other.facility === appointment.facility) === index,
    )
    .map((appointment): FacilityView => {
      const name = appointment.facility!;
      const hospital = hospitalOf(hospitals, { id: appointment.facilityId, name });
      return {
        id: appointment.facilityId ?? slug(name),
        name,
        hospitalId: appointment.facilityId,
        location: hospital?.location ?? null,
        photoUrl: hospital?.photoUrl ?? null,
        lastVisit: null,
        firstVisit: null,
        records: 0,
      };
    });
  return [...known, ...booked];
}

/** A facility's tile when it has no photo: "LUTH" → "LU", "ABC Hospital" → "AH". */
export function facilityInitials(name: string) {
  const word = name.trim();
  return /\s/.test(word) ? initials(word) : word.slice(0, 2).toUpperCase();
}

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

/** The header card's line: "Ikeja, Lagos · Linked since Mar 2025" ("—" for what's unknown). */
export function facilityHeaderLine(facility: FacilityView) {
  const since = facility.firstVisit
    ? `Linked since ${monthYear.format(new Date(facility.firstVisit))}`
    : null;
  return [facility.location, since].filter(Boolean).join(" · ") || "—";
}

/** The kinds of record a facility's page lists, each on its own page. */
export type FacilityRecordKind = "lab-results" | "prescriptions" | "imaging" | "notes";

/** How each kind is named: its tile, its page, a count of it, its search box and older group. */
export const facilityRecordKinds: Record<
  FacilityRecordKind,
  {
    tile: string;
    title: string;
    one: string;
    many: string;
    search: string;
    older: string;
    /** This month and older side by side on a wide screen, rather than one above the other. */
    columns: boolean;
  }
> = {
  "lab-results": {
    tile: "Lab Results",
    title: "Lab results",
    one: "lab result",
    many: "lab results",
    search: "Search lab results",
    older: "Older",
    columns: true,
  },
  prescriptions: {
    tile: "Prescriptions",
    title: "Prescriptions",
    one: "prescription",
    many: "prescriptions",
    search: "Search prescriptions",
    older: "Older",
    columns: true,
  },
  imaging: {
    tile: "Imaging",
    title: "Imaging",
    one: "scan",
    many: "scans",
    search: "Search imaging",
    older: "Older",
    columns: true,
  },
  notes: {
    tile: "Notes & Reports",
    title: "Notes & reports",
    one: "note & report",
    many: "notes & reports",
    search: "Search notes & reports",
    older: "Earlier",
    columns: false,
  },
};

/** Whether a URL segment names a kind of record. */
export const isFacilityRecordKind = (value: string): value is FacilityRecordKind =>
  Object.hasOwn(facilityRecordKinds, value);

/** One record a facility holds, as its page lists it. */
export type FacilityRecord = {
  id: string;
  title: string;
  /** "Once daily · Dr. Adaeze Okafor" ("—" when nothing's known). */
  caption: string;
  at: string;
  isNew: boolean;
  /** The page it opens, if it has one. */
  opens: { page: "result" | "scan" | "visit"; id: string } | null;
};

export type FacilityRecords = Record<FacilityRecordKind, FacilityRecord[]>;

const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ") || "—";
const newestFirst = (a: FacilityRecord, b: FacilityRecord) => compareTimes(b.at, a.at);
const capitalised = (text: string | null) =>
  text ? text.charAt(0).toUpperCase() + text.slice(1) : null;

/**
 * A facility's records by kind, newest first: its lab tests and scans, the medicines prescribed
 * at its visits, and its visit notes and other documents. TODO(api): a lab test's discipline
 * ("Haematology") and a prescription's own record aren't linked to a facility, so the lines use
 * what the visit says.
 */
export function facilityRecords(
  name: string,
  sources: {
    visits: VisitSummary[];
    tests: LabTest[];
    scans: ScanView[];
    drugs: DrugRecord[];
    documents: FacilityDocument[];
  },
): FacilityRecords {
  const visits = sources.visits.filter((visit) => visit.facility === name);
  return {
    "lab-results": sources.tests
      .filter((test) => test.facility === name)
      .map((test) => ({
        id: test.id,
        title: test.name,
        caption: line(test.report?.specimen, test.orderedBy),
        at: test.at,
        isNew: test.isNew,
        opens: { page: "result" as const, id: test.id },
      }))
      .sort(newestFirst),
    prescriptions: visits
      .flatMap((visit) =>
        visit.drugs.map((drug, index) => ({
          id: `${visit.id}-rx-${index}`,
          title: drug.name,
          caption: line(
            capitalised(frequencyOfDrug(drugNamed(sources.drugs, drug.name))),
            visit.clinician?.name,
          ),
          at: visit.at,
          isNew: false,
          opens: { page: "visit" as const, id: visit.id },
        })),
      )
      .sort(newestFirst),
    imaging: sources.scans
      .filter((scan) => scan.facility === name)
      .map((scan) => ({
        id: scan.id,
        title: scan.name,
        caption: line(scan.report?.type, scan.report?.reportedBy ?? scan.orderedBy),
        at: scan.scannedAt,
        isNew: scan.isNew,
        opens: { page: "scan" as const, id: scan.id },
      }))
      .sort(newestFirst),
    notes: [
      ...visits.filter(hasSummary).map((visit) => ({
        id: `visit-${visit.id}`,
        title: visit.clinician?.specialty
          ? `${visit.clinician.specialty} visit note`
          : "Visit note",
        caption: line("Visit note", visit.clinician?.name),
        at: visit.at,
        isNew: false,
        opens: { page: "visit" as const, id: visit.id },
      })),
      ...sources.documents.map((document) => ({
        id: `document-${document.id}`,
        title: document.title,
        caption: line(document.kind, document.by),
        at: document.at,
        isNew: false,
        // TODO(api): no page for a facility's document yet.
        opens: null,
      })),
    ].sort(newestFirst),
  };
}

/** A kind's tile and card line: how many, how many are new, and the latest one's date. */
export function recordSummary(records: FacilityRecord[]) {
  return {
    count: records.length,
    newCount: records.filter((record) => record.isNew).length,
    latest: records[0]?.at ?? null,
  };
}

/** "Latest 12 Oct", or null with nothing yet. */
export function latestLabel(latest: string | null) {
  return latest ? `Latest ${formatDayMonth(new Date(latest))}` : null;
}

/** A row's date: "Today", else "12 Oct". */
export function recordDate(at: string, now = new Date()) {
  const date = new Date(at);
  return date.toDateString() === now.toDateString() ? "Today" : formatDayMonth(date);
}

const monthName = new Intl.DateTimeFormat("en-GB", { month: "long" });

/**
 * Records this month under the month's name ("October"), the rest under `olderLabel` ("Older",
 * "Earlier"), keeping their order and leaving out an empty group.
 */
export function groupRecords(records: FacilityRecord[], olderLabel: string, now = new Date()) {
  const thisMonth = (at: string) => {
    const date = new Date(at);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  };
  return [
    { label: monthName.format(now), records: records.filter((record) => thisMonth(record.at)) },
    { label: olderLabel, records: records.filter((record) => !thisMonth(record.at)) },
  ].filter((group) => group.records.length > 0);
}

/** The records whose title or line has `query` in it (all of them for a blank query). */
export function searchRecords(records: FacilityRecord[], query: string) {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return records;
  return records.filter((record) =>
    `${record.title} ${record.caption}`.toLowerCase().includes(wanted),
  );
}

export type FacilityDoctor = { name: string; specialty: string | null; lastSeen: string };

/** The clinicians who saw the patient at a facility, the most recently seen first. */
export function facilityDoctors(visits: VisitSummary[], name: string, now = new Date()) {
  const doctors: FacilityDoctor[] = [];
  for (const visit of visits) {
    if (visit.facility !== name || !visit.clinician || new Date(visit.at) > now) continue;
    const known = doctors.find((doctor) => doctor.name === visit.clinician?.name);
    if (!known) {
      doctors.push({
        name: visit.clinician.name,
        specialty: visit.clinician.specialty,
        lastSeen: visit.at,
      });
    } else if (visit.at > known.lastSeen) known.lastSeen = visit.at;
  }
  return doctors.sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
}
