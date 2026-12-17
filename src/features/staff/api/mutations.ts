import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type AppointmentUnit, appointmentsUrl, staffKeys } from "@/features/staff/api/queries";
import { anyResponseSchema, closedAppointmentSchema } from "@/features/staff/api/schemas";
import type { ChangePasswordValues, EditProfileValues } from "@/features/staff/lib/schemas";
import { request } from "@/lib/api";
import { PASSWORD_CHANGED, useLogOut } from "@/hooks/use-log-out";

/**
 * Change the signed-in member's name or phone. Refreshes everything, since their name shows in
 * every dashboard's top bar (each under its own feature's key).
 */
export function useUpdateStaffProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ firstName, lastName, phone }: EditProfileValues) =>
      request(anyResponseSchema, {
        method: "PATCH",
        url: "/api/auth/staff/profile/update",
        data: { firstname: firstName, lastname: lastName, phone_num: phone },
      }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

/**
 * Email a code to `email`, the first step of changing the account's email. The API needs the
 * account's password too (16 Dec handoff): a wrong one is a 400 on `password`, and an address
 * another account has a 400 on `new_email`.
 */
export function useSendEmailChangeCode() {
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      request(anyResponseSchema, {
        method: "POST",
        url: "/api/auth/email/send-otp",
        data: { new_email: email, password },
      }),
  });
}

/** Confirm the emailed code, which switches the account to the new email. */
export function useVerifyEmailChangeCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      request(anyResponseSchema, {
        method: "PATCH",
        url: "/api/auth/email/verify-otp",
        data: { otp: code },
      }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

/**
 * A password change signs the account out on every device, this one included: after it, the
 * session is cleared and they sign in again with the new password.
 */
export function useChangePassword() {
  const logOut = useLogOut();
  return useMutation({
    mutationFn: ({ currentPassword, newPassword }: ChangePasswordValues) =>
      request(anyResponseSchema, {
        method: "PATCH",
        url: "/api/auth/password",
        data: { old_password: currentPassword, new_password: newPassword },
      }),
    onSuccess: () => logOut(PASSWORD_CHANGED),
  });
}

/**
 * Mark a lab's or radiology unit's confirmed appointment as seen (`completed`); it moves out of
 * Today/Upcoming. Only the unit's staff of the booked member's role may, and the API's own message
 * says so. A hospital appointment has no close: checking the patient in completes it, or it
 * becomes `missed` (15 Dec handoff).
 */
export function useCloseAppointment(unit: Exclude<AppointmentUnit, "hospital">) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request(closedAppointmentSchema, {
        method: "POST",
        url: `${appointmentsUrl(unit)}/${encodeURIComponent(id)}/close`,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

/**
 * The nurse gives an appointment booked with them to a doctor, optionally at another time or
 * with another note (each sent only when it changed). It then leaves the nurse's lists.
 */
export function useAssignAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      doctorId,
      at,
      note,
    }: {
      id: string;
      doctorId: string;
      /** A new time, or undefined to keep it. */
      at?: Date;
      /** A new note, or undefined to keep it. */
      note?: string;
    }) =>
      request(anyResponseSchema, {
        method: "PATCH",
        url: `/api/hospital-ops/appointments/${encodeURIComponent(id)}/assign`,
        data: {
          doctor_id: doctorId,
          ...(at && { scheduled_time: at.toISOString() }),
          ...(note !== undefined && { note }),
        },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: staffKeys.all }),
  });
}
