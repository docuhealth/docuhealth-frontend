import { z } from "zod";
import { paginated } from "@/lib/api";
import { type PatientRecord, patientRecordSchema, sexOf } from "@/lib/patient-record";
import {
  fullName,
  optionalText,
  staffMemberSchema,
  staffProfileSchema,
  staffRoleLabels,
  text,
} from "@/lib/staff-profile";

const count = z.number().int().nonnegative();

/**
 * The signed-in member and their hospital, for the dashboard's shell and greeting, from
 * `GET /api/auth/staff/profile`. TODO(api): there's no endpoint for unread notification and
 * message counts yet, so they're 0; the API has no title (e.g. "Dr.") either.
 */
export const receptionistProfileSchema = staffProfileSchema.transform(({ user, hospital }) => ({
  hospital: {
    id: hospital.id,
    name: hospital.name,
    bannerUrl: hospital.bannerUrl,
    logoUrl: hospital.logoUrl,
  },
  user: {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    avatarUrl: null,
  },
  unreadNotifications: 0,
}));
export type ReceptionistProfile = z.infer<typeof receptionistProfileSchema>;

/** A count and its change as a percentage; `change` is `null` when there's nothing to compare. */
const countWithPercent = z.object({ count, change: z.number().nullable() });

/** The dashboard's headline numbers. */
const receptionOverviewSchema = z.object({
  /** Every check-in ever at the hospital, whatever the period. */
  totalCheckIns: count,
  /** Open check-ins not yet with a doctor, right now (whatever the period). */
  waitingInQueue: count,
  /** Check-ins created today, Lagos time (whatever the period). */
  checkedInToday: count,
  /** Appointments scheduled in the period, against the period before. */
  appointments: countWithPercent,
});
export type ReceptionOverview = z.infer<typeof receptionOverviewSchema>;

export const appointmentDayLabels = {
  today: "Today",
  tomorrow: "Tomorrow",
  upcoming: "Upcoming",
} as const;
export type AppointmentDay = keyof typeof appointmentDayLabels;

export const appointmentStatusLabels = {
  upcoming: "Upcoming",
  pending: "Pending",
  confirmed: "Confirmed",
  past: "Past",
  arrived: "Arrived",
  checked_in: "Checked In",
  in_progress: "In-Progress",
  cancelled: "Cancelled",
  missed: "Missed",
} as const;
type AppointmentStatus = keyof typeof appointmentStatusLabels;

/** One day's (or the later) appointments; `counts` covers every tab whatever the search. */
const appointmentListSchema = z.object({
  counts: z.object({ today: count, tomorrow: count, upcoming: count }),
  items: z.array(
    z.object({
      id: z.string(),
      at: z.iso.datetime({ offset: true }),
      patient: z.object({
        id: z.string(),
        name: z.string(),
        phone: z.string(),
        avatarUrl: z.url().nullable(),
      }),
      /** e.g. "Follow-up". */
      reason: z.string(),
      status: z.enum(
        Object.keys(appointmentStatusLabels) as [AppointmentStatus, ...AppointmentStatus[]],
      ),
    }),
  ),
});
export type AppointmentList = z.infer<typeof appointmentListSchema>;

const appointmentSchema = appointmentListSchema.shape.items.element;
export type Appointment = z.infer<typeof appointmentSchema>;

/** Why an appointment is being cancelled, in the order the cancel dialog offers them. */
export const cancellationReasonLabels = {
  schedule_conflict: "Schedule conflict",
  feeling_better: "Feeling better",
  transport_issues: "Transport issues",
  cost_concerns: "Cost concerns",
  will_rebook_later: "Will rebook later",
  other: "Other",
} as const;
export type CancellationReason = keyof typeof cancellationReasonLabels;

/** One appointment opened from the calendar, with what the front desk needs to manage it. */
const appointmentDetailSchema = appointmentSchema.extend({
  patient: z.object({
    id: z.string(),
    name: z.string(),
    /** Digits only. */
    hin: z.string(),
    phone: z.string().nullable(),
    email: z.email().nullable(),
  }),
  /** Who booked it in, e.g. "Front desk" or "Dr. Adebayo". */
  bookedWith: z.string(),
  /** The sqid of the staff member it's with, or null on older appointments. */
  staffId: z.string().nullable(),
  /** Still `pending`: the front desk confirms it, naming who will see the patient. */
  awaitingConfirmation: z.boolean(),
  note: z.string().nullable(),
  cancellationReason: z.string().nullable(),
  rescheduleReason: z.string().nullable(),
});
export type AppointmentDetail = z.infer<typeof appointmentDetailSchema>;

/** In the order the gender select lists them. */
export const sexLabels = {
  male: "Male",
  female: "Female",
  prefer_not_to_say: "Prefer not to say",
} as const;
export type Sex = keyof typeof sexLabels;

const sex = z.enum(Object.keys(sexLabels) as [Sex, ...Sex[]]);

/** An appointment on the Appointments page, with enough of the patient to tell them apart. */
const calendarAppointmentSchema = appointmentSchema.extend({
  patient: appointmentSchema.shape.patient.extend({
    /** Digits only. */
    hin: z.string(),
    dateOfBirth: z.iso.date(),
    sex,
  }),
});
export type CalendarAppointment = z.infer<typeof calendarAppointmentSchema>;

/**
 * The Appointments page: every appointment from `from` up to `to` (cancelled ones too, earliest
 * first), and that span's numbers.
 */
const appointmentCalendarSchema = z.object({
  summary: z.object({
    /** Every appointment in the span, cancelled ones included. */
    booked: count,
    // `null` where the API has no figure yet (TODO(api)).
    /** Percentage against the span of the same length before. */
    bookedChange: z.number().nullable(),
    checkedIn: count,
    cancelled: count,
    /** How many more (or, negative, fewer) were cancelled than in the span before. */
    cancelledChange: z.number().int().nullable(),
    openSlots: count.nullable(),
    /** Every slot the front desk can book in the span. */
    totalSlots: count.nullable(),
  }),
  items: z.array(calendarAppointmentSchema),
});
export type AppointmentCalendar = z.infer<typeof appointmentCalendarSchema>;

/** Where a checked-in patient is in their visit; the same states the admin's queue shows. */
export const queueStatusLabels = {
  pending: "Pending",
  in_progress: "In-progress",
  completed: "Completed",
} as const;
export type QueueStatus = keyof typeof queueStatusLabels;

/** Patients checked in and waiting, longest wait first. */
const receptionQueueSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      patient: z.object({
        id: z.string(),
        name: z.string(),
        hin: z.string(),
        avatarUrl: z.url().nullable(),
      }),
      /** Why they came in, e.g. "Lab Results". */
      reason: z.string(),
      status: z.enum(Object.keys(queueStatusLabels) as [QueueStatus, ...QueueStatus[]]),
      waitMinutes: count,
    }),
  ),
});
export type ReceptionQueue = z.infer<typeof receptionQueueSchema>;
export type QueueEntry = ReceptionQueue["items"][number];

/** Registered patients whose HIN matches the one looked up (one, or none). */
const patientLookupSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      /** Digits only, e.g. "1233456789000". */
      hin: z.string(),
      dateOfBirth: z.iso.date(),
      sex,
      avatarUrl: z.url().nullable(),
      phone: z.string().nullable(),
      email: z.email().nullable(),
    }),
  ),
});
export type PatientLookup = z.infer<typeof patientLookupSchema>;
export type FoundPatient = PatientLookup["items"][number];

/** How a patient pays for their care. */
export const coverageLabels = {
  hmo: "HMO Patient",
  nhis: "NHIS Patient",
  private: "Private Patient",
} as const;
type Coverage = keyof typeof coverageLabels;

export const visitKindLabels = { appointment: "Appointment", check_in: "Check-In" } as const;
export type VisitKind = keyof typeof visitKindLabels;

export const visitStatusLabels = { checked_in: "Checked in", checked_out: "Checked out" } as const;
type VisitStatus = keyof typeof visitStatusLabels;

const visitStatus = z.enum(Object.keys(visitStatusLabels) as [VisitStatus, ...VisitStatus[]]);

/** Someone linked to a patient's account: a dependent they manage, or a proxy managing theirs. */
const linkedPersonSchema = z.object({
  id: z.string(),
  name: z.string(),
  avatarUrl: z.url().nullable(),
  dateOfBirth: z.iso.date(),
  sex,
  /** How the guardian is related to the dependant, e.g. "Mother". */
  relationship: z.string().nullable(),
  lastVisitAt: z.iso.datetime({ offset: true }).nullable(),
});
export type LinkedPerson = z.infer<typeof linkedPersonSchema>;

/**
 * One patient's profile for the front desk. A patient with `proxies` is a dependent, whose
 * account someone else manages; anyone else may manage `dependents` of their own.
 */
const patientProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Digits only. */
  hin: z.string(),
  dateOfBirth: z.iso.date(),
  sex,
  avatarUrl: z.url().nullable(),
  /** `null` when the API's value has no match here. */
  coverage: z.enum(Object.keys(coverageLabels) as [Coverage, ...Coverage[]]).nullable(),
  phone: z.string().nullable(),
  email: z.email().nullable(),
  address: z.string().nullable(),
  /** Who to call in an emergency, as the patient gave it; read-only here. */
  emergencyContact: z.object({ name: z.string(), phone: z.string().nullable() }).nullable(),
  /** e.g. "Dr. Sarah Adeyemi"; `null` until one is assigned. */
  assignedDoctor: z.string().nullable(),
  /** Check-ins and attended appointments at this hospital, all time. */
  totalVisits: count,
  // Each `department` (e.g. "General Medicine") is `null` when it isn't known.
  /** `null` until they've visited. */
  lastVisit: z
    .object({ at: z.iso.datetime({ offset: true }), department: z.string().nullable() })
    .nullable(),
  /** `status` is `null` when the check-in isn't among the visits loaded. */
  lastCheckIn: z
    .object({ at: z.iso.datetime({ offset: true }), status: visitStatus.nullable() })
    .nullable(),
  upcomingAppointment: z
    .object({ at: z.iso.datetime({ offset: true }), department: z.string().nullable() })
    .nullable(),
  /** Past appointments and check-ins, latest first. */
  visits: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(Object.keys(visitKindLabels) as [VisitKind, ...VisitKind[]]),
      checkedInAt: z.iso.datetime({ offset: true }),
      checkedOutAt: z.iso.datetime({ offset: true }).nullable(),
      status: visitStatus,
    }),
  ),
  dependents: z.array(linkedPersonSchema),
  proxies: z.array(linkedPersonSchema),
});
export type PatientProfile = z.infer<typeof patientProfileSchema>;

export const requestStatusLabels = {
  pending: "Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
} as const;
type RequestStatus = keyof typeof requestStatusLabels;

/** A follow-up a doctor asked the front desk to book, waiting for the patient to agree a time. */
const appointmentRequestSchema = z.object({
  id: z.string(),
  /** e.g. "Follow-up visit". */
  reason: z.string(),
  /** e.g. "Dr. Adebayo". */
  requestedBy: z.string(),
  requestedAt: z.iso.datetime({ offset: true }),
  /** When the doctor would like to see them. */
  proposedAt: z.iso.datetime({ offset: true }),
  note: z.string().nullable(),
  status: z.enum(Object.keys(requestStatusLabels) as [RequestStatus, ...RequestStatus[]]),
});
export type AppointmentRequest = z.infer<typeof appointmentRequestSchema>;

/** What the front desk reviews before a patient in the queue leaves. */
const checkOutSummarySchema = z.object({
  patient: z.object({
    id: z.string(),
    name: z.string(),
    hin: z.string(),
    phone: z.string().nullable(),
    email: z.email().nullable(),
  }),
  appointmentRequests: z.array(appointmentRequestSchema),
});
export type CheckOutSummary = z.infer<typeof checkOutSummarySchema>;

/** How a guardian is related to the child they're linked to. */
export const relationshipLabels = {
  mother: "Mother",
  father: "Father",
  grandparent: "Grandparent",
  sibling: "Sibling",
  aunt_uncle: "Aunt / Uncle",
  legal_guardian: "Legal guardian",
  other: "Other",
} as const;
export type Relationship = keyof typeof relationshipLabels;

/** How the front desk confirmed the guardian: the API's fixed `confirmed_by` list (PR 295). */
export const confirmedByLabels = {
  birth_certificate: "Birth certificate",
  attestation_of_birth: "Attestation of birth",
  hospital_birth_record: "Hospital birth record",
  antenatal_record: "Antenatal or delivery record",
  immunisation_card: "Immunisation card",
  naming_certificate: "Naming or baptism certificate",
  school_record: "School record",
  hospital_record: "Existing hospital record",
  marriage_certificate: "Marriage certificate",
  adoption_order: "Adoption order",
  guardianship_order: "Court guardianship order",
  custody_order: "Court custody order",
  foster_placement_letter: "Foster placement letter",
  social_welfare_letter: "Social welfare letter",
  sworn_affidavit: "Sworn affidavit",
  parent_consent_letter: "Written consent from a parent",
  community_leader_letter: "Letter from a community or religious leader",
  hmo_card: "HMO or NHIA enrolment card",
  parent_declaration: "Parent’s declaration, no document",
  other: "Other",
} as const;
export type ConfirmedBy = keyof typeof confirmedByLabels;

/** A child linked to a guardian: the child (new or existing) and who they're linked to. */
const dependentLinkedSchema = z.object({
  child: z.object({
    id: z.string(),
    name: z.string(),
    /** Digits only. */
    hin: z.string(),
  }),
  guardian: z.object({ id: z.string(), name: z.string() }),
});
export type DependentLinked = z.infer<typeof dependentLinkedSchema>;

/** The patient just registered, and the HIN they'll use from now on. */
const registeredPatientSchema = z.object({
  id: z.string(),
  /** Digits only. */
  hin: z.string(),
});
export type RegisteredPatient = z.infer<typeof registeredPatientSchema>;

// ---------------------------------------------------------------------------------------------
// The real API's shapes (docs/api/openapi.json, and the 25 Nov dashboards handoff
// for the dashboard endpoints) and how they become the models above. TODO(api) marks what the API
// doesn't send yet; see docs/backend-gaps-v2-migration.md, section 7.

const dateTime = z.iso.datetime({ offset: true });

const sentence = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replaceAll("_", " ");

/** `GET /api/patients/{hin}/details`: a registered patient. */
export const patientDetailsSchema = patientRecordSchema;
export type PatientDetails = PatientRecord;

/** The patient lookup's match. */
export const toFoundPatient = (patient: PatientDetails): FoundPatient => ({
  id: patient.id,
  name: patient.name,
  hin: patient.hin,
  dateOfBirth: patient.dateOfBirth,
  sex: patient.sex,
  avatarUrl: patient.avatarUrl,
  phone: patient.phone,
  email: patient.email,
});

/** `GET /api/patients/{hin}/visit-metrics`: their visits at this hospital, at a glance. */
export const visitMetricsSchema = z.object({
  total_visits: count,
  last_visit: dateTime.nullish(),
  last_check_in: dateTime.nullish(),
  upcoming_appointment: z.object({ scheduled_time: dateTime }).nullish(),
  patient_info: z.object({
    /** How they pay here: `private`, `hmo` or `company`. */
    acct_type: optionalText,
  }),
});
type VisitMetrics = z.infer<typeof visitMetricsSchema>;

/** How a guardian is related to the patient, e.g. "mother" → "Mother", "step_father" → "Step father". */
const relationshipOf = (value: string | null) =>
  value === null
    ? null
    : value in relationshipLabels
      ? relationshipLabels[value as Relationship]
      : sentence(value);

/**
 * `GET /api/patients/{hin}/guardianship`: the patient's guardians (`direction: "guardian"`) and
 * dependants (`"dependant"`).
 */
export const guardianshipPageSchema = paginated(
  z
    .object({
      hin: z.string(),
      firstname: text,
      lastname: text,
      dob: z.string(),
      gender: optionalText,
      last_visit: dateTime.nullish(),
      direction: z.enum(["guardian", "dependant"]),
      relationship: optionalText,
    })
    .transform((person) => ({
      direction: person.direction,
      person: {
        // Profiles are addressed by HIN.
        id: person.hin,
        name: fullName(person.firstname, person.lastname) || person.hin,
        avatarUrl: null,
        dateOfBirth: person.dob,
        sex: sexOf(person.gender),
        relationship: relationshipOf(person.relationship),
        lastVisitAt: person.last_visit ?? null,
      } satisfies LinkedPerson,
    })),
);
type LinkedRow = z.infer<typeof guardianshipPageSchema>["items"][number];

/** `GET /api/patients/{hin}/visits` (no `type`): check-ins and appointments, newest first. */
export const visitTimelineSchema = paginated(
  z.object({
    appointment: z
      .object({
        sqid: z.string(),
        status: optionalText,
        scheduled_time: dateTime,
        closed_at: dateTime.nullish(),
      })
      .nullish(),
    check_in: z
      .object({ sqid: z.string(), created_at: dateTime, closed_at: dateTime.nullish() })
      .nullish(),
  }),
);
type VisitTimeline = z.infer<typeof visitTimelineSchema>;

/** The appointment statuses the API counts as a visit. */
const attendedStatuses = new Set(["confirmed", "completed"]);

/**
 * The timeline → the visit history: every check-in, and the attended appointments up to `now`
 * (pending, cancelled and future ones aren't visits). Closed means checked out.
 */
function toVisits({ items }: VisitTimeline, now: number): PatientProfile["visits"] {
  return items.flatMap(({ appointment, check_in }): PatientProfile["visits"] => {
    if (check_in) {
      return [
        {
          id: check_in.sqid,
          kind: "check_in",
          checkedInAt: check_in.created_at,
          checkedOutAt: check_in.closed_at ?? null,
          status: check_in.closed_at ? "checked_out" : "checked_in",
        },
      ];
    }
    if (
      appointment &&
      attendedStatuses.has(appointment.status ?? "") &&
      new Date(appointment.scheduled_time).getTime() <= now
    ) {
      return [
        {
          id: appointment.sqid,
          kind: "appointment",
          checkedInAt: appointment.scheduled_time,
          checkedOutAt: appointment.closed_at ?? null,
          status: appointment.closed_at ? "checked_out" : "checked_in",
        },
      ];
    }
    return [];
  });
}

/**
 * The profile page, from the patient's details, visit metrics, linked people and visits.
 * TODO(api): no assigned doctor, and no department for a visit or appointment.
 */
export function toPatientProfile(
  patient: PatientDetails,
  metrics: VisitMetrics,
  linked: LinkedRow[],
  timeline: VisitTimeline,
  now = Date.now(),
): PatientProfile {
  const visits = toVisits(timeline, now);
  const lastCheckIn = metrics.last_check_in;
  // The visit-metrics' check-in has no status; the timeline's copy of it says if it's closed.
  const lastCheckInVisit = visits.find(
    (visit) =>
      visit.kind === "check_in" &&
      lastCheckIn &&
      new Date(visit.checkedInAt).getTime() === new Date(lastCheckIn).getTime(),
  );
  // TODO(api): `company` has no match in the design's coverage labels, so it shows none.
  const coverage =
    (["hmo", "private"] as const).find((type) => type === metrics.patient_info.acct_type) ?? null;
  return {
    ...toFoundPatient(patient),
    coverage,
    address: patient.address,
    emergencyContact: patient.emergencyContact,
    assignedDoctor: null,
    totalVisits: metrics.total_visits,
    lastVisit: metrics.last_visit ? { at: metrics.last_visit, department: null } : null,
    lastCheckIn: lastCheckIn ? { at: lastCheckIn, status: lastCheckInVisit?.status ?? null } : null,
    upcomingAppointment: metrics.upcoming_appointment
      ? { at: metrics.upcoming_appointment.scheduled_time, department: null }
      : null,
    visits,
    dependents: linked.flatMap(({ direction, person }) =>
      direction === "dependant" ? [person] : [],
    ),
    proxies: linked.flatMap(({ direction, person }) => (direction === "guardian" ? [person] : [])),
  };
}

/** `HospitalAppointment`, as the API returns it. */
const appointmentRead = z.object({
  sqid: z.string(),
  status: z.string(),
  scheduled_time: dateTime,
  type: optionalText,
  note: optionalText,
  cancellation_reason: optionalText,
  reschedule_reason: optionalText,
  staff: z.object({ sqid: optionalText, firstname: text, lastname: text }).nullish(),
  /** The check-in made from it (null when nobody was checked in from it). */
  check_in_status: optionalText,
  facility_info: z.object({ name: text, type: optionalText }).nullish(),
  patient: z.object({
    hin: text,
    firstname: text,
    lastname: text,
    phone_num: optionalText,
    email: optionalText,
    dob: z.string().nullish(),
    gender: optionalText,
  }),
});
type AppointmentRead = z.infer<typeof appointmentRead>;

/**
 * An appointment the patient may have come for: `GET /api/hospital-ops/appointments/due/<hin>`,
 * or the rows an `AppointmentDueError` carries. Due means pending or confirmed, at the hospital
 * itself, from 30 minutes ago to an hour ahead, with nobody checked in from it yet.
 */
const dueAppointmentSchema = appointmentRead.transform((appointment) => ({
  id: appointment.sqid,
  at: appointment.scheduled_time,
  reason: appointment.type ? sentence(appointment.type) : appointment.note?.trim() || "Appointment",
  with: appointment.staff
    ? fullName(appointment.staff.firstname, appointment.staff.lastname)
    : null,
}));
export type DueAppointment = z.output<typeof dueAppointmentSchema>;

export const dueAppointmentPageSchema = paginated(dueAppointmentSchema);
export const dueAppointmentListSchema = z.array(dueAppointmentSchema);

/** `CheckIn`: the check-in just made (201). */
export const createdCheckInSchema = z.object({
  sqid: z.string(),
  appointment: z.string().nullish(),
});

export const appointmentPageSchema = z.object({
  count: count,
  results: z.array(appointmentRead),
});

/** Only a list's total, e.g. `?size=1` to count a tab. */
export const countOnlySchema = z.object({ count: count }).transform(({ count }) => count);

/**
 * The API's appointment status and its check-in's (`check_in_status`) → the design's. Checked in
 * from: "Checked In" while the patient waits, "In-Progress" once a nurse or doctor has them,
 * "Past" once the visit is closed. Cancelled and missed stay so, and open appointments
 * ("pending" / "confirmed") whose time has passed show as "Past".
 */
function statusOf(
  status: string,
  scheduledTime: string,
  checkIn: string | null = null,
  now = Date.now(),
): AppointmentStatus {
  if (checkIn === "pending") return "checked_in";
  if (checkIn === "closed") return "past";
  if (checkIn) return "in_progress";
  if (status === "completed") return "checked_in";
  if (status === "cancelled") return "cancelled";
  if (status === "missed") return "missed";
  if (new Date(scheduledTime).getTime() < now) return "past";
  if (status === "confirmed") return "confirmed";
  return "pending";
}

export const toAppointment = (appointment: AppointmentRead): Appointment => ({
  id: appointment.sqid,
  at: appointment.scheduled_time,
  patient: {
    id: appointment.patient.hin,
    name: fullName(appointment.patient.firstname, appointment.patient.lastname),
    phone: appointment.patient.phone_num ?? "",
    avatarUrl: null,
  },
  // Fall back to the booking note when no appointment type is set.
  reason: appointment.type ? sentence(appointment.type) : appointment.note?.trim() || "Appointment",
  status: statusOf(appointment.status, appointment.scheduled_time, appointment.check_in_status),
});

export const toCalendarAppointment = (appointment: AppointmentRead): CalendarAppointment => {
  const base = toAppointment(appointment);
  return {
    ...base,
    patient: {
      ...base.patient,
      hin: appointment.patient.hin,
      dateOfBirth: appointment.patient.dob ?? "1900-01-01",
      sex: sexOf(appointment.patient.gender),
    },
  };
};

const toAppointmentDetail = (appointment: AppointmentRead): AppointmentDetail => ({
  ...toAppointment(appointment),
  patient: {
    id: appointment.patient.hin,
    name: fullName(appointment.patient.firstname, appointment.patient.lastname),
    hin: appointment.patient.hin,
    phone: appointment.patient.phone_num,
    email: appointment.patient.email,
  },
  // The API says who the appointment is with, not who booked it.
  bookedWith: appointment.staff
    ? fullName(appointment.staff.firstname, appointment.staff.lastname)
    : "Front desk",
  staffId: appointment.staff?.sqid ?? null,
  awaitingConfirmation: appointment.status === "pending",
  note: appointment.note,
  cancellationReason: appointment.cancellation_reason,
  rescheduleReason: appointment.reschedule_reason,
});

/**
 * `GET /api/hospital-ops/appointments/{sqid}` and `POST …/{sqid}/confirm`: one appointment.
 */
export const appointmentDetailReadSchema = appointmentRead.transform(toAppointmentDetail);

/**
 * `GET /api/auth/staff?is_active=true`: the hospital's active staff, for choosing who a patient
 * will see. Those with a clinical role only (not the front desk, nor an admin without a role).
 */
/** `ArmInfo`: one of the hospital's active lab, radiology or other units. */
export const armPageSchema = paginated(
  z.object({ sqid: z.string(), type: optionalText, name: text }),
);

/** `StaffMembershipBasicInfo`: one of a facility's own staff, from its public staff list. */
export const facilityStaffSchema = paginated(
  z.object({
    sqid: z.string(),
    firstname: text,
    lastname: text,
    role: optionalText,
    specialization: optionalText,
  }),
).transform(({ items }) =>
  items
    .filter(({ role }) => role !== "receptionist")
    .map(({ sqid, firstname, lastname, role, specialization }) => {
      const name = fullName(firstname, lastname);
      return {
        id: sqid,
        name: role === "doctor" ? `Dr. ${name}` : name,
        role:
          specialization ||
          (role && role in staffRoleLabels
            ? staffRoleLabels[role as keyof typeof staffRoleLabels]
            : null),
      };
    }),
);

export const bookableStaffSchema = paginated(staffMemberSchema).transform(({ items }) =>
  items
    .filter(({ role }) => role !== null && role !== "receptionist")
    .map(({ id, name, role }) => ({
      id,
      name: role === "doctor" ? `Dr. ${name}` : name,
      role: role && staffRoleLabels[role],
    })),
);

/** `GET /api/hospital-ops/operation-metrics`: the receptionist dashboard's numbers. */
export const operationMetricsSchema = z
  .object({
    total_checkins: count,
    waiting_in_queue: count,
    checked_in_today: count,
    this_period_appointments: z.object({ count, percent_change: z.number().nullish() }),
  })
  .transform((metrics): ReceptionOverview => ({
    totalCheckIns: metrics.total_checkins,
    waitingInQueue: metrics.waiting_in_queue,
    checkedInToday: metrics.checked_in_today,
    appointments: {
      count: metrics.this_period_appointments.count,
      change: metrics.this_period_appointments.percent_change ?? null,
    },
  }));

/** `GET /api/hospital-ops/appointments-overview`: the Appointments page's numbers. */
export const appointmentsOverviewSchema = z
  .object({
    appointments_booked: z.object({ count, percent_change: z.number().nullish() }),
    /** The period's appointments checked in at the desk (was `in_progress_appointments`). */
    checked_in_appointments: count,
    // Counted by when they were booked: the API stores no cancellation time.
    cancelled_appointments: z.object({ count, change: z.number().int().nullish() }),
  })
  .transform((overview) => ({
    booked: overview.appointments_booked.count,
    bookedChange: overview.appointments_booked.percent_change ?? null,
    checkedIn: overview.checked_in_appointments,
    cancelled: overview.cancelled_appointments.count,
    cancelledChange: overview.cancelled_appointments.change ?? null,
  }));

/**
 * `GET /api/hospital-ops/patients-check-ins`: every check-in at the hospital, newest first,
 * closed ones included. `status` is `pending`, `nursing_active`, `nursing_idle`, `doctor_idle`,
 * `doctor_active`, `doctor_seen` or `closed`.
 */
export const checkInPageSchema = paginated(
  z.object({
    /** The check-in's (the queue entry's) id. */
    sqid: z.string(),
    patient_info: z.object({ hin: text, firstname: text, lastname: text }),
    status: optionalText,
    created_at: dateTime,
  }),
);

/** A check-in's status → the queue's. */
export function queueStatusOf(status: string | null): QueueStatus {
  if (!status || status === "pending") return "pending";
  if (status === "doctor_seen" || status === "closed") return "completed";
  return "in_progress";
}

/** `POST /api/auth/signup/verify-code` → the token step 3 needs. */
export const signupTokenSchema = z
  .object({ signup_token: z.string() })
  .transform(({ signup_token }) => ({ verificationToken: signup_token }));

/** `POST /api/auth/signup/desk/complete`: the new patient (no id, so the HIN stands in). */
export const signedUpPatientSchema = z
  .object({ hin: z.string() })
  .transform(({ hin }): RegisteredPatient => ({ id: hin, hin }));

/** `POST /api/patients/{hin}/dependants`: the new child. */
export const createdDependantSchema = z.object({
  hin: z.string(),
  firstname: text,
  lastname: text,
});

/** Replies to writes whose body the app doesn't use. */
export const anyResponseSchema = z.unknown();
