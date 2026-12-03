import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  type AccountProfile,
  accountProfileQuery,
  genders,
} from "@/features/patient/api/pending-settings";
import type { DetailsValues, PasswordValues } from "@/features/patient/lib/settings";
import { request } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";
import { PASSWORD_CHANGED, useLogOut } from "@/hooks/use-log-out";

// The Account tab's real endpoints. Changing the email checks a code sent to the new address;
// the phone (`PATCH /api/patients/profile`) isn't checked by the API.

/**
 * Change the password (`PATCH /api/auth/password`); the API checks the current one. It signs the
 * account out on every device, this one included, so the session is cleared after it.
 */
export function useChangePassword() {
  const logOut = useLogOut();
  return useMutation({
    mutationFn: ({
      currentPassword,
      newPassword,
    }: Pick<PasswordValues, "currentPassword" | "newPassword">) =>
      request(z.unknown(), {
        method: "PATCH",
        url: "/api/auth/password",
        data: { old_password: currentPassword, new_password: newPassword },
      }),
    onSuccess: () => logOut(PASSWORD_CHANGED),
  });
}

/** Patch the signed-in user as the session holds them, e.g. after a new email or phone. */
function updateSessionUser(fields: { email?: string; phone?: string }) {
  const { session, setSession } = useAuthStore.getState();
  if (session) setSession({ ...session, user: { ...session.user, ...fields } });
}

/** Change the phone number (`PATCH /api/patients/profile`). */
export function useUpdatePhone() {
  return useMutation({
    mutationFn: (phone: string) =>
      request(z.unknown(), {
        method: "PATCH",
        url: "/api/patients/profile",
        data: { phone_num: phone },
      }),
    onSuccess: (_, phone) => updateSessionUser({ phone }),
  });
}

/** Send a code to a new email (`POST /api/auth/email/send-otp`), the first step of changing it. */
export function useSendEmailCode() {
  return useMutation({
    mutationFn: (newEmail: string) =>
      request(z.unknown(), {
        method: "POST",
        url: "/api/auth/email/send-otp",
        data: { new_email: newEmail },
      }),
  });
}

/** Confirm the code (`PATCH /api/auth/email/verify-otp`): the account's email becomes `email`. */
export function useVerifyEmailCode() {
  return useMutation({
    mutationFn: ({ code }: { code: string; email: string }) =>
      request(z.unknown(), {
        method: "PATCH",
        url: "/api/auth/email/verify-otp",
        data: { otp: code },
      }),
    onSuccess: (_, { email }) => updateSessionUser({ email }),
  });
}

const savedProfileSchema = z.looseObject({
  dob: z.string().nullish(),
  gender: z.enum(genders).nullish(),
  street: z.string().nullish(),
  city: z.string().nullish(),
  state: z.string().nullish(),
});

/** The reply carries the profile, bare or in `data` (the envelope isn't documented). */
const updatedPatientSchema = z
  .looseObject({
    profile: savedProfileSchema.optional(),
    data: z.looseObject({ profile: savedProfileSchema.optional() }).nullish(),
  })
  .transform((body) => body.profile ?? body.data?.profile ?? null);

/**
 * Change the sex and address (`PATCH /api/patients/update`). The name, NIN and date of birth are
 * locked in the design. The reply's profile fills in the Account tab, which has nothing else to
 * read it from (see `accountProfileQuery`).
 */
export function useUpdateDetails() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ gender, street, city, state }: DetailsValues) =>
      request(updatedPatientSchema, {
        method: "PATCH",
        url: "/api/patients/update",
        data: { profile: { gender, street, city, state } },
      }),
    onSuccess: (saved, values) =>
      queryClient.setQueryData(
        accountProfileQuery().queryKey,
        (profile: AccountProfile | undefined) =>
          profile && {
            ...profile,
            ...values,
            ...(saved?.dob && { dob: saved.dob }),
          },
      ),
  });
}

/**
 * Close the patient's app account (`DELETE /api/patients/delete`). TODO(api): it takes no body,
 * so the password the dialog asks for isn't checked by the API.
 */
export function useDeleteAccount() {
  return useMutation({
    mutationFn: () => request(z.unknown(), { method: "DELETE", url: "/api/patients/delete" }),
  });
}
