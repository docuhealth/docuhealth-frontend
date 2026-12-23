import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { codeSentResponseSchema, request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";
import { genderOf } from "@/lib/patient-record";
import { receptionistKeys } from "@/features/receptionist/api/queries";
import {
  anyResponseSchema,
  type CancellationReason,
  cancellationReasonLabels,
  appointmentDetailReadSchema,
  createdCheckInSchema,
  createdDependantSchema,
  type DueAppointment,
  dueAppointmentListSchema,
  type DependentLinked,
  type ConfirmedBy,
  patientDetailsSchema,
  type Relationship,
  relationshipLabels,
  type Sex,
  signedUpPatientSchema,
  signupTokenSchema,
} from "@/features/receptionist/api/schemas";
import { homeContactBody, type HomeContactValues } from "@/lib/home-contact";

// The front desk's actions on the real API. Those the design has but the API can't do yet fail
// with NotAvailableYetError (TODO(api); see docs/backend-gaps-v2-migration.md, section 7).

/**
 * The check-in was refused because the patient has an appointment due now: check them in from
 * one of `due`, or skip it (`error.type` "AppointmentDueError"; the rows are under
 * `error.errors.due_appointments`).
 */
export class AppointmentDueError extends Error {
  readonly due: DueAppointment[];

  constructor(message: string, due: DueAppointment[]) {
    super(message);
    this.name = "AppointmentDueError";
    this.due = due;
  }
}

/** The `AppointmentDueError` in a refused check-in, if that's why it was refused. */
function appointmentDueError(error: unknown) {
  if (!isAxiosError(error) || error.response?.status !== 400) return null;
  const body = error.response.data as {
    message?: unknown;
    error?: { type?: unknown; errors?: { due_appointments?: unknown } };
  } | null;
  if (body?.error?.type !== "AppointmentDueError") return null;
  const due = dueAppointmentListSchema.safeParse(body.error.errors?.due_appointments ?? []);
  return new AppointmentDueError(
    typeof body.message === "string"
      ? body.message
      : "The patient has an appointment due. Check them in from it, or skip it.",
    due.success ? due.data : [],
  );
}

export type CheckInRequest = {
  hin: string;
  /**
   * The sqid of the due appointment they came for; "skip" when they're here for something else;
   * null with nothing due.
   */
  appointment: string | null;
};

/**
 * Check a patient in (`POST /api/hospital-ops/check-ins`): from the due appointment they came
 * for (which completes it), past it ("skip": it's left as it is, and becomes missed 30 minutes
 * after its time), or with nothing due. If an appointment turned up due meanwhile, it fails with
 * an `AppointmentDueError` carrying it.
 */
export function useCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ hin, appointment }: CheckInRequest) => {
      try {
        return await request(createdCheckInSchema, {
          method: "POST",
          url: "/api/hospital-ops/check-ins",
          data: {
            patient: hin,
            ...(appointment === "skip"
              ? { skip_appointment: true }
              : appointment
                ? { appointment }
                : {}),
          },
        });
      } catch (error) {
        throw appointmentDueError(error) ?? error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

/**
 * Check a patient in the queue out (close their check-in). Refreshes every receptionist query,
 * since it shortens the queue and changes the overview's numbers. TODO(api): the endpoint is
 * documented for doctors; check the front desk may use it.
 */
export function useCheckOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      request(anyResponseSchema, {
        method: "POST",
        url: `/api/hospital-ops/check-ins/${encodeURIComponent(id)}/close`,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

/** Confirm or cancel a doctor's appointment request. TODO(api): no endpoint yet. */
export function useAnswerAppointmentRequest() {
  return useMutation({
    mutationFn: async (_answer: { id: string; answer: "confirm" | "cancel" }) => {
      throw new NotAvailableYetError("Answering appointment requests");
    },
  });
}

/** The patient's one contact at sign-up: it gets the code and becomes their login. */
export type VerifyBy = "phone" | "email";

/** Only the chosen contact: sending both is a 400 (16 Dec handoff). */
const oneContact = ({ email, phone }: { email: string; phone: string }, verifyBy: VerifyBy) =>
  verifyBy === "phone" ? { phone } : { email };

/** Step 1 of registering someone at the desk: who they are and how to reach them. */
type SignupDetails = {
  firstName: string;
  lastName: string;
  otherName: string;
  sex: Sex;
  /** ISO date (`YYYY-MM-DD`). */
  dateOfBirth: string;
  email: string;
  phone: string;
};

/**
 * Start a desk signup: the API takes every detail now and sends the code to the patient's phone
 * or email (`verifyBy`, which becomes their login), and says where (masked) in `destination`. It
 * answers the same whether or not the contact already has an account; the code step tells
 * (409 `account_exists`). Sending again sends a fresh code (for "Resend Code").
 */
export function useSendSignupCode() {
  return useMutation({
    mutationFn: ({ details, verifyBy }: { details: SignupDetails; verifyBy: VerifyBy }) =>
      request(codeSentResponseSchema, {
        method: "POST",
        url: "/api/auth/signup/desk",
        data: {
          firstname: details.firstName,
          lastname: details.lastName,
          middlename: details.otherName || undefined,
          gender: genderOf(details.sex),
          dob: details.dateOfBirth,
          ...oneContact(details, verifyBy),
        },
      }),
  });
}

/**
 * Check the code the patient received, with the same contacts as when it was sent; the token it
 * returns goes with their registration.
 */
export function useVerifySignupCode() {
  return useMutation({
    mutationFn: ({
      email,
      phone,
      verifyBy,
      code,
    }: {
      email: string;
      phone: string;
      verifyBy: VerifyBy;
      code: string;
    }) =>
      request(signupTokenSchema, {
        method: "POST",
        url: "/api/auth/signup/verify-code",
        data: { ...oneContact({ email, phone }, verifyBy), code },
      }),
  });
}

/** Step 3: address, emergency contact, NIN and password. The details went in step 1. */
function completeSignup({
  nin,
  password,
  verificationToken,
  home,
}: {
  nin: string;
  password: string;
  verificationToken: string;
  home: HomeContactValues;
}) {
  return request(signedUpPatientSchema, {
    method: "POST",
    url: "/api/auth/signup/desk/complete",
    data: { signup_token: verificationToken, nin, password, ...homeContactBody(home) },
  });
}

/** Create a patient's account. Refreshes every receptionist query, since lookups can now find them. */
export function useRegisterPatient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      patient: SignupDetails & {
        nin: string;
        password: string;
        verificationToken: string;
        home: HomeContactValues;
      },
    ) => completeSignup(patient),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

const appointmentUrl = (id: string, action: string) =>
  `/api/hospital-ops/appointments/${encodeURIComponent(id)}/${action}`;

/**
 * Book a patient (`patientId`, their HIN) in at `at` (ISO) with the staff member `staffId`. The
 * appointment starts `pending`. Refreshes every receptionist query.
 */
export function useBookAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      patientId,
      staffId,
      facilityId,
      at,
      note,
    }: {
      patientId: string;
      staffId: string;
      /** The hospital's sqid, or one of its active units' (required since 15 Dec). */
      facilityId: string;
      at: string;
      note: string;
    }) =>
      request(anyResponseSchema, {
        method: "POST",
        url: "/api/hospital-ops/appointments/book",
        data: {
          patient: patientId,
          staff: staffId,
          facility: facilityId,
          scheduled_time: at,
          note: note || undefined,
        },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

/**
 * Confirm a pending appointment (most are patients' bookings from the app), naming the staff
 * member who will see the patient. Refreshes every receptionist query.
 */
export function useConfirmAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, staffId }: { id: string; staffId: string }) =>
      request(appointmentDetailReadSchema, {
        method: "POST",
        url: appointmentUrl(id, "confirm"),
        data: { staff: staffId },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

/**
 * Move an appointment to `at` (ISO); its status stays as it is. The note is sent only when it
 * changed, since sending it replaces the patient's reason for the visit. Refreshes every
 * receptionist query.
 */
export function useRescheduleAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      at,
      note,
      previousNote,
    }: {
      id: string;
      at: string;
      note: string;
      previousNote: string | null;
    }) =>
      request(anyResponseSchema, {
        method: "PATCH",
        url: appointmentUrl(id, "reschedule"),
        data: { scheduled_time: at, ...(note !== (previousNote ?? "") && { note }) },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

/**
 * Cancel an appointment, saying why: the reason's label, or the details for "Other". Refreshes
 * every receptionist query.
 */
export function useCancelAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      reason,
      details,
    }: {
      id: string;
      reason: CancellationReason;
      details: string;
    }) =>
      request(anyResponseSchema, {
        method: "POST",
        url: appointmentUrl(id, "cancel"),
        data: {
          cancellation_reason:
            reason === "other" && details ? details : cancellationReasonLabels[reason],
        },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

/**
 * Create an account for a guardian bringing a child in. Their email is optional, since the phone
 * is what's verified. Refreshes every receptionist query, since lookups can now find them.
 */
export function useRegisterGuardian() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      guardian: Omit<SignupDetails, "email"> & {
        email: string | null;
        nin: string;
        password: string;
        verificationToken: string;
        home: HomeContactValues;
      },
    ) => completeSignup(guardian),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}

/**
 * Link a new child to a guardian (`guardianId` is their HIN). Refreshes every receptionist query,
 * since both profiles change. TODO(api): an existing patient can't be linked as a dependant yet.
 */
export function useLinkDependent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (link: {
      guardianId: string;
      child:
        { id: string } | { firstName: string; lastName: string; dateOfBirth: string; sex: Sex };
      relationship: Relationship;
      confirmedBy: ConfirmedBy;
      /** What it was, when `confirmedBy` is "other". */
      confirmedByOther: string;
      primaryContact: boolean;
      canConsentToTreatment: boolean;
    }): Promise<DependentLinked> => {
      if ("id" in link.child) throw new NotAvailableYetError("Linking a child already on record");
      const child = await request(createdDependantSchema, {
        method: "POST",
        url: `/api/patients/${encodeURIComponent(link.guardianId)}/dependants`,
        data: {
          firstname: link.child.firstName,
          lastname: link.child.lastName,
          dob: link.child.dateOfBirth,
          gender: genderOf(link.child.sex),
          relationship: relationshipLabels[link.relationship],
          is_primary_contact: link.primaryContact,
          can_consent: link.canConsentToTreatment,
          confirmed_by: link.confirmedBy,
          // Refused with any other value.
          ...(link.confirmedBy === "other" && { confirmed_by_other: link.confirmedByOther }),
        },
      });
      // The reply is the child alone; the guardian's name comes from their record.
      const guardian = await request(patientDetailsSchema, {
        url: `/api/patients/${encodeURIComponent(link.guardianId)}/details`,
      });
      return {
        child: {
          id: child.hin,
          name: `${child.firstname} ${child.lastname}`.trim(),
          hin: child.hin,
        },
        guardian: { id: guardian.id, name: guardian.name },
      };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: receptionistKeys.all }),
  });
}
