import { z } from "zod";
import { durationOf, durationSchema, frequencyOf } from "@/lib/clinical";
import { fullName, optionalText, text } from "@/lib/staff-profile";
import { bloodPressureText } from "@/lib/clinical";

// The patient's own records on the real API (docs/api/openapi.json): their visit summaries
// (`GET /api/records/summaries/{hin}`), appointments (`GET /api/hospital-ops/appointments/mine`)
// and drug records (`GET /api/pharmacy/patients/drug-records`). TODO(api): much of the design
// has no source yet (allergies, blood group, genotype, immunizations, documents, bills, scan
// images); see docs/backend-gaps-v2-migration.md ("Patient dashboard"). These parsers are from
// the schema only: no patient test account has shown a real reply yet.

const facility = z
  .object({ name: text, sqid: optionalText })
  .nullish()
  .transform((info) => (info?.name ? info.name : null));

const clinician = z
  .object({ firstname: text, lastname: text, role: optionalText, specialization: optionalText })
  .nullish()
  .transform((info) => {
    const name = info && fullName(info.firstname, info.lastname);
    if (!name) return null;
    return { name: info.role === "doctor" ? `Dr. ${name}` : name, specialty: info.specialization };
  });

const number = z
  .number()
  .nullish()
  .transform((value) => value ?? null);

/** One set of vital signs: the latest feeds the home page's snapshot. */
const vitalsSchema = z
  .object({
    created_at: z.string(),
    systolic: number,
    diastolic: number,
    blood_pressure: optionalText,
    weight: number,
    height: number,
    bmi: number,
    heart_rate: number,
    temp: number,
  })
  .nullish()
  .transform((vitals) =>
    vitals
      ? {
          at: vitals.created_at,
          bloodPressure: bloodPressureText(vitals),
          weight: vitals.weight,
          bmi: vitals.bmi,
          heartRate: vitals.heart_rate,
          temperature: vitals.temp,
        }
      : null,
  );
export type Vitals = NonNullable<z.output<typeof vitalsSchema>>;

/** One thing ordered at a visit: a test, a scan or a medicine, by name, with its status. */
type Ordered = { name: string; status: string | null };

/** A list the API types, read leniently: an entry that doesn't parse is left out. */
const lenientList = <T extends z.ZodType>(entry: T) =>
  z
    .array(z.unknown())
    .nullish()
    .transform((entries) =>
      (entries ?? []).flatMap((value) => {
        const parsed = entry.safeParse(value);
        return parsed.success ? [parsed.data as z.output<T>] : [];
      }),
    );

const named = (value: { name: string; status: string | null }): Ordered[] =>
  value.name ? [{ name: value.name, status: value.status }] : [];

/**
 * `lab_tests_info`: the visit's lab orders (`LabTestOrderRead`), each test in them with its
 * status. TODO(api): `items_info` is still a `string` in the schema; it arrives as the order's
 * items, each with `test_info` and `status`. A patient gets a test's `result_info` only once a
 * doctor accepts it, so a test the lab has finished but no doctor has accepted is "result pending".
 */
const labOrders = lenientList(
  z.object({
    items_info: lenientList(
      z.object({
        test_info: z.object({ name: text }).nullish(),
        status: optionalText,
        result_info: z.unknown().optional(),
      }),
    ),
  }),
).transform((orders) =>
  orders.flatMap((order) =>
    order.items_info.flatMap((item) =>
      named({
        name: item.test_info?.name ?? "",
        status: item.result_info
          ? item.status
          : item.status?.startsWith("result_")
            ? "result_pending"
            : item.status,
      }),
    ),
  ),
);

/** `scans_info`: the visit's scan orders (`ScanOrderWithResultsRead`), each scan with its status. */
const scanOrders = lenientList(
  z.object({
    items_info: lenientList(
      z.object({ scan_info: z.object({ name: text }), status: optionalText }),
    ),
  }),
).transform((orders) =>
  orders.flatMap((order) =>
    order.items_info.flatMap((item) => named({ name: item.scan_info.name, status: item.status })),
  ),
);

/**
 * `drug_orders_info`: the visit's prescriptions (`DrugOrderRead`), each medicine ("Amlodipine 10
 * mg", as the drug records name it) with its dispensing status.
 */
const drugOrders = lenientList(
  z.object({
    drugs_info: lenientList(
      z.object({
        drug_record: z.object({ name: text, strength: optionalText }),
        status: optionalText,
      }),
    ),
  }),
).transform((orders) =>
  orders.flatMap((order) =>
    order.drugs_info.flatMap((item) =>
      named({
        name: [item.drug_record.name, item.drug_record.strength].filter(Boolean).join(" "),
        status: item.status,
      }),
    ),
  ),
);

/**
 * One set of vital signs from the patient's history (`GET /api/records/vital-signs/mine`). Its
 * `notes` are the nurse's own and never shown to the patient, so they aren't read.
 */
export const vitalReadingSchema = z
  .object({
    sqid: z.string(),
    created_at: z.string(),
    systolic: number,
    diastolic: number,
    blood_pressure: optionalText,
    temp: number,
    resp_rate: number,
    heart_rate: number,
    height: number,
    weight: number,
    spo2: number,
    bmi: number,
    staff_info: clinician,
    hospital_info: facility,
  })
  .transform((reading) => ({
    id: reading.sqid,
    at: reading.created_at,
    bloodPressure: bloodPressureText(reading),
    temperature: reading.temp,
    breathingRate: reading.resp_rate,
    heartRate: reading.heart_rate,
    height: reading.height,
    weight: reading.weight,
    spo2: reading.spo2,
    bmi: reading.bmi,
    recordedBy: reading.staff_info?.name ?? null,
    facility: reading.hospital_info,
  }));
export type VitalReading = z.output<typeof vitalReadingSchema>;

/** Free text the schema leaves untyped (`treatment_plan`, `care_instructions`): a string or null. */
const looseText = z
  .unknown()
  .transform((value) => (typeof value === "string" && value.trim() ? value.trim() : null));

const additionalNote = z
  .object({ note: optionalText, created_at: optionalText })
  .transform((entry) => ({ note: entry.note, at: entry.created_at }));

/** One visit summary: who saw the patient where, what they found, and what they ordered. */
export const visitSummarySchema = z
  .object({
    id: z.union([z.number(), z.string()]).transform(String),
    created_at: z.string(),
    chief_complaint: optionalText,
    primary_diagnosis: optionalText,
    hospital_info: facility,
    staff_info: clinician,
    vital_signs_info: vitalsSchema,
    lab_tests_info: labOrders,
    scans_info: scanOrders,
    drug_orders_info: drugOrders,
    treatment_plan: looseText,
    care_instructions: looseText,
    additional_notes: z.array(additionalNote).nullish(),
  })
  .transform((visit) => ({
    id: visit.id,
    at: visit.created_at,
    complaint: visit.chief_complaint,
    diagnosis: visit.primary_diagnosis,
    facility: visit.hospital_info,
    clinician: visit.staff_info,
    vitals: visit.vital_signs_info,
    labTests: visit.lab_tests_info,
    scans: visit.scans_info,
    drugs: visit.drug_orders_info,
    /** The clinician's note for the patient: the treatment plan, care instructions, then notes. */
    note:
      [
        visit.treatment_plan,
        visit.care_instructions,
        ...(visit.additional_notes ?? []).map((entry) => entry.note),
      ]
        .filter(Boolean)
        .join("\n\n") || null,
  }));
export type VisitSummary = z.output<typeof visitSummarySchema>;

/** `missed`: a hospital appointment nobody was checked in from, 30 minutes after its time. */
export const appointmentStatuses = [
  "pending",
  "confirmed",
  "cancelled",
  "completed",
  "missed",
] as const;

/** Where an appointment is: a hospital, or one of its lab or radiology units. */
const placeSchema = z.object({ name: text, sqid: optionalText, type: optionalText }).nullish();

/**
 * `HospitalAppointment`, from `GET /api/hospital-ops/appointments/mine` and the visit timeline.
 * `note` is the reason for the visit; `last_visited` the time of the patient's latest completed
 * appointment before this one. The place is `facility_info` (`hospital_info` before the 15 Dec
 * appointments handoff, still read in case an older reply comes back). A pending lab or radiology
 * appointment can have no staff member yet.
 */
export const appointmentSchema = z
  .object({
    sqid: z.string(),
    status: z.enum(appointmentStatuses).nullish(),
    scheduled_time: z.string(),
    type: optionalText,
    note: optionalText,
    cancellation_reason: optionalText,
    reschedule_reason: optionalText,
    last_visited: optionalText,
    staff: clinician,
    facility_info: placeSchema,
    hospital_info: placeSchema,
  })
  .transform(({ facility_info, hospital_info, ...appointment }) => {
    const place = facility_info ?? hospital_info;
    return {
      id: appointment.sqid,
      status: appointment.status ?? null,
      at: appointment.scheduled_time,
      type: appointment.type,
      note: appointment.note,
      cancellationReason: appointment.cancellation_reason,
      rescheduleReason: appointment.reschedule_reason,
      lastVisited: appointment.last_visited,
      clinician: appointment.staff,
      facility: place?.name || null,
      /** The facility's sqid, which booking and free times go by. */
      facilityId: place?.sqid ?? null,
      /** "hospital", "laboratory" or "radiology". */
      facilityType: place?.type ?? null,
    };
  });
export type Appointment = z.output<typeof appointmentSchema>;

const drugStatuses = ["ongoing", "completed", "stopped"] as const;
export type DrugStatus = (typeof drugStatuses)[number];

/** A hospital as the medicines list names it, with the sqid its `facility` filter takes. */
const drugHospital = z
  .object({ name: text, sqid: optionalText })
  .nullish()
  .transform((info) => (info?.name ? { id: info.sqid ?? null, name: info.name } : null));

export const drugRecordSchema = z
  .object({
    sqid: z.string(),
    name: text,
    strength: optionalText,
    dose_form: optionalText,
    route: optionalText,
    frequency: optionalText,
    duration: durationSchema,
    quantity: z.number().nullish(),
    unit: optionalText,
    status: z.enum(drugStatuses).nullish(),
    created_at: z.string(),
    fulfillment_status: optionalText,
    dispensed_at: optionalText,
    /** When the course ends; null until the pharmacy hands it over (19 Dec handoff). */
    ends_at: optionalText,
    hospital_info: drugHospital,
    /** Only when a doctor wrote it; a nurse-charted or old record has none. */
    prescribed_by_info: clinician,
    pharmacy_info: z
      .object({ name: text })
      .nullish()
      .transform((info) => info?.name || null),
  })
  .transform((drug) => ({
    id: drug.sqid,
    name: [drug.name, drug.strength].filter(Boolean).join(" "),
    /** "Tablet · Oral · Once daily". */
    how: [drug.dose_form, drug.route, drug.frequency && frequencyOf(drug.frequency)]
      .filter(Boolean)
      .map((part) => String(part).charAt(0).toUpperCase() + String(part).slice(1))
      .join(" · "),
    quantity: drug.quantity != null ? `${drug.quantity} ${drug.unit ?? ""}`.trim() : null,
    duration: durationOf(drug.duration),
    status: drug.status ?? null,
    at: drug.created_at,
    dispensing: drug.fulfillment_status,
    /** When the pharmacy gave it: only for `dispensed` (an unavailable one also has a time). */
    dispensedAt: drug.fulfillment_status === "dispensed" ? drug.dispensed_at : null,
    endsAt: drug.ends_at,
    facility: drug.hospital_info?.name ?? null,
    facilityId: drug.hospital_info?.id ?? null,
    prescribedBy: drug.prescribed_by_info?.name ?? null,
    pharmacy: drug.pharmacy_info,
  }));
export type DrugRecord = z.output<typeof drugRecordSchema>;

/** A check-in at a facility, from the patient's visit timeline (`GET /api/patients/visits`). */
const checkInSchema = z
  .object({
    sqid: z.string(),
    status: optionalText,
    hospital_info: facility,
    created_at: z.string(),
    closed_at: optionalText,
  })
  .transform((checkIn) => ({
    id: checkIn.sqid,
    at: checkIn.created_at,
    facility: checkIn.hospital_info,
    /** Still at the facility: not checked out yet. */
    open: !checkIn.closed_at && checkIn.status !== "closed",
    closedAt: checkIn.closed_at,
  }));
export type CheckIn = z.output<typeof checkInSchema>;

/**
 * A stay in hospital, from the visits list (19 Dec handoff). `nights_stayed` counts whole Lagos
 * days to the discharge, or to today while still admitted (same day is 0).
 */
const admissionSchema = z
  .object({
    sqid: z.string(),
    status: optionalText,
    hospital_info: facility,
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
export type Admission = z.output<typeof admissionSchema>;

/**
 * One row of the patient's visits list: a check-in, an appointment or an admission, at its time
 * (a booking at its scheduled time, so future ones come first). Only the matching key is filled.
 */
export const timelineEntrySchema = z.object({
  type: z.enum(["appointment", "check-in", "admission"]),
  time: z.string(),
  appointment: appointmentSchema.nullish(),
  check_in: checkInSchema.nullish(),
  admission: admissionSchema.nullish(),
});

/** The patient's own visit numbers (`GET /api/patients/visit-metrics`). */
export const visitMetricsSchema = z
  .object({
    total_visits: z.number(),
    last_visit: optionalText,
    last_check_in: optionalText,
    upcoming_appointment: z
      .object({ sqid: z.string(), status: optionalText, scheduled_time: z.string() })
      .nullish(),
    patient_info: z
      .object({
        firstname: optionalText,
        lastname: optionalText,
        hin: z.union([z.string(), z.number()]).nullish(),
      })
      .nullish(),
  })
  .transform((metrics) => ({
    /** The patient's name and HIN: login and `/me` don't send a name. */
    name:
      fullName(metrics.patient_info?.firstname ?? "", metrics.patient_info?.lastname ?? "") || null,
    hin: metrics.patient_info?.hin != null ? String(metrics.patient_info.hin) : null,
    totalVisits: metrics.total_visits,
    lastVisit: metrics.last_visit,
    lastCheckIn: metrics.last_check_in,
    upcomingAt: metrics.upcoming_appointment?.scheduled_time ?? null,
  }));
