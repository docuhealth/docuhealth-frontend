import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { paginated, request } from "@/lib/api";
import { bloodPressureText } from "@/lib/clinical";
import { fullName, optionalText, text } from "@/lib/staff-profile";

// The patient's record reads over existing data (19 Dec handoff, PR 114): the timeline, the
// records of one visit, and the facilities they've been to. All take `X-Acting-For` (a guardian
// for a dependant, a proxy with `view`), need no plan, and only show what a patient may see:
// vital signs, SOAP notes, drug records, accepted lab results and scan reports, and the doctor's
// discharge form. Times are Lagos times.

const PAGE = { page: 1, size: 100 } as const;

const hospital = z
  .object({ name: text, sqid: optionalText })
  .nullish()
  .transform((info) => (info?.name ? { id: info.sqid ?? null, name: info.name } : null));

/** Which existing read opens the whole record; null for vital signs and drug records. */
const openAsSchema = z
  .object({
    type: z.enum(["soap_note", "inpatient_discharge", "lab_result", "scan_result"]),
    id: z.union([z.string(), z.number()]).transform(String),
  })
  .nullish()
  .catch(null);

const number = z.union([z.number(), z.string()]).nullish().catch(null);

const person = z
  .object({ firstname: text, lastname: text, role: optionalText })
  .nullish()
  .catch(null)
  .transform((info) => {
    const name = info && fullName(info.firstname, info.lastname);
    if (!name) return null;
    return info.role === "doctor" ? `Dr. ${name}` : name;
  });

/**
 * The record itself, in the patient read of its type (`VitalSignsRead`, `SOAPNoteRead`,
 * `DrugRecordRead`, `LabTestResultRead`, `ScanResultRead`, `DoctorDischargeFormRead`). Only what
 * a row's lines need is read.
 */
const recordData = z
  .looseObject({
    // Vital signs.
    systolic: number,
    diastolic: number,
    blood_pressure: number,
    heart_rate: number,
    // A drug record.
    name: optionalText.catch(null),
    strength: optionalText.catch(null),
    // A SOAP note or discharge form.
    chief_complaint: optionalText.catch(null),
    primary_diagnosis: optionalText.catch(null),
    // A lab result. The test is null when the result has no order.
    test_info: z.object({ name: text }).nullish().catch(null),
    interpretation: optionalText.catch(null),
    parameters_info: z
      .array(
        z.object({
          value: z.union([z.string(), z.number()]).nullish(),
          parameter_info: z.object({ name: text, unit: optionalText }).nullish(),
        }),
      )
      .catch([]),
    // A scan result. The scan is null when it has no order.
    scan_info: z.object({ name: text }).nullish().catch(null),
    impression: optionalText.catch(null),
    // Who made it.
    staff_info: person,
    discharged_by_info: person,
  })
  .nullish()
  .catch(null);

const recordTypes = [
  "vital_signs",
  "soap_note",
  "drug_record",
  "lab_test_result",
  "scan_result",
  "doctor_discharge_form",
] as const;
type RecordType = (typeof recordTypes)[number];

/** One record, as the timeline and a visit's records list it. */
const recordRowSchema = z
  .object({
    sqid: z.string(),
    record_type: z.string(),
    created_at: z.string(),
    hospital_info: hospital,
    open_as: openAsSchema,
    record: recordData,
  })
  .transform((row) => {
    const record = row.record;
    const value = record?.parameters_info.find(
      (entry) => entry.parameter_info?.name && entry.value != null && entry.value !== "",
    );
    return {
      id: row.sqid,
      type: (recordTypes as readonly string[]).includes(row.record_type)
        ? (row.record_type as RecordType)
        : null,
      at: row.created_at,
      facility: row.hospital_info,
      openAs: row.open_as ?? null,
      bloodPressure: record ? bloodPressureText(record) : null,
      heartRate: record?.heart_rate ?? null,
      drug: [record?.name, record?.strength].filter(Boolean).join(" ") || null,
      complaint: record?.chief_complaint ?? null,
      diagnosis: record?.primary_diagnosis ?? null,
      /** What was tested or scanned: "Full blood count". */
      ordered: record?.test_info?.name || record?.scan_info?.name || null,
      /** A lab result's first value: "Haemoglobin 11.2 g/dL". */
      value: value
        ? [value.parameter_info!.name, value.value, value.parameter_info!.unit]
            .filter(Boolean)
            .join(" ")
        : null,
      interpretation: record?.interpretation ?? null,
      impression: record?.impression ?? null,
      by: record?.staff_info ?? record?.discharged_by_info ?? null,
    };
  });
export type RecordRow = z.output<typeof recordRowSchema>;

/** A check-in, as the timeline gives it. */
const visitCheckIn = z
  .object({
    sqid: z.string(),
    status: optionalText,
    hospital_info: hospital,
    created_at: z.string(),
    closed_at: optionalText,
  })
  .transform((checkIn) => ({
    id: checkIn.sqid,
    at: checkIn.created_at,
    facility: checkIn.hospital_info,
    open: !checkIn.closed_at && checkIn.status !== "closed",
  }));

/** An admission, as the timeline and visits list give it. */
const visitAdmission = z
  .object({
    sqid: z.string(),
    hospital_info: hospital,
    created_at: z.string(),
    discharge_date: optionalText,
    nights_stayed: z.number().int().nullish(),
  })
  .transform((admission) => ({
    id: admission.sqid,
    at: admission.created_at,
    facility: admission.hospital_info,
    dischargedAt: admission.discharge_date,
    nights: admission.nights_stayed ?? null,
  }));

/** One timeline entry: a record, a check-in or an admission (only the matching key is filled). */
export const timelineItemSchema = z
  .object({
    type: z.enum(["record", "check-in", "admission"]),
    time: z.string(),
    record: recordRowSchema.nullish(),
    check_in: visitCheckIn.nullish(),
    admission: visitAdmission.nullish(),
  })
  .transform((item) => ({
    at: item.time,
    record: item.record ?? null,
    checkIn: item.check_in ?? null,
    admission: item.admission ?? null,
  }));
export type TimelineItem = z.output<typeof timelineItemSchema>;

/** The timeline's categories, as the API names them. */
const timelineCategories = [
  "visits",
  "results",
  "imaging",
  "medication",
  "vitals",
  "notes",
] as const;
export type TimelineCategory = (typeof timelineCategories)[number];

const recordKeys = {
  all: ["patient", "records"] as const,
  timeline: (category: TimelineCategory | null, facility: string | null) =>
    [...recordKeys.all, "timeline", { category, facility }] as const,
  visit: (kind: VisitKind, id: string) => [...recordKeys.all, "visit", kind, id] as const,
  facilities: () => [...recordKeys.all, "facilities"] as const,
};

/**
 * Records, check-ins and admissions across every hospital, newest first
 * (`GET /api/records/timeline/mine`); appointments aren't on it. `facility` is a sqid from the
 * facilities list.
 */
export const timelineQuery = (category: TimelineCategory | null, facility: string | null) =>
  queryOptions({
    queryKey: recordKeys.timeline(category, facility),
    queryFn: () =>
      request(paginated(timelineItemSchema), {
        url: "/api/records/timeline/mine",
        params: { ...PAGE, category: category ?? undefined, facility: facility ?? undefined },
        headers: actingHeaders(),
      }),
    select: (page) => page.items,
    placeholderData: keepPreviousData,
  });

export type VisitKind = "check-in" | "admission";

/**
 * The records of one check-in or admission, oldest first
 * (`GET /api/records/check-ins/mine/<sqid>/records`, `…/admissions/mine/<sqid>/records`). A
 * pending or rejected result isn't on it. Someone else's visit, or an unknown one, is a 404.
 */
export const visitRecordsQuery = (kind: VisitKind, id: string) =>
  queryOptions({
    queryKey: recordKeys.visit(kind, id),
    queryFn: () =>
      request(paginated(recordRowSchema), {
        url: `/api/records/${kind === "check-in" ? "check-ins" : "admissions"}/mine/${encodeURIComponent(id)}/records`,
        params: PAGE,
        headers: actingHeaders(),
      }),
    select: (page) => page.items,
    retry: false,
  });

/** A facility the patient has been to (`GET /api/records/facilities/mine`). */
const myFacilitySchema = z
  .object({
    sqid: z.string(),
    name: text,
    type: optionalText,
    street: optionalText,
    city: optionalText,
    state: optionalText,
    country: optionalText,
    last_visit: optionalText,
    records_count: z.number().int().nullish(),
  })
  .transform((facility) => ({
    id: facility.sqid,
    name: facility.name,
    type: facility.type,
    /** "Ikeja, Lagos". */
    location: [facility.city, facility.state].filter(Boolean).join(", ") || null,
    lastVisit: facility.last_visit,
    records: facility.records_count ?? 0,
  }));
export type MyFacility = z.output<typeof myFacilitySchema>;

/** The facilities the patient has been to, newest last visit first. */
export const myFacilitiesQuery = () =>
  queryOptions({
    queryKey: recordKeys.facilities(),
    queryFn: () =>
      request(paginated(myFacilitySchema), {
        url: "/api/records/facilities/mine",
        params: PAGE,
        headers: actingHeaders(),
      }),
    select: (page) => page.items,
  });
