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

// The Account tab's real endpoints. A new phone or email is checked with a code sent to it, and
// both need the account's password (16 Dec handoff).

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
function updateSessionUser(fields: Partial<NonNullable<ReturnType<typeof currentUser>>>) {
  const { session, setSession } = useAuthStore.getState();
  if (session) setSession({ ...session, user: { ...session.user, ...fields } });
}
const currentUser = () => useAuthStore.getState().session?.user;

/** The sign-in phone or email (16 Dec handoff): both change the same way. */
export type ContactKind = "phone" | "email";

/**
 * Send a code to a new phone or email (`POST /api/auth/<kind>/send-otp`), with the account's
 * current password. The same number or address proves one that was never verified (e.g. a phone
 * from old data). A wrong password is a 400 on `password`; a number or address another account
 * holds, or a phone we can't text, a 400 on `new_phone` / `new_email`; too soon again a 429.
 */
export function useSendContactCode(kind: ContactKind) {
  return useMutation({
    mutationFn: ({ value, password }: { value: string; password: string }) =>
      request(z.unknown(), {
        method: "POST",
        url: `/api/auth/${kind}/send-otp`,
        data: { [kind === "phone" ? "new_phone" : "new_email"]: value, password },
      }),
  });
}

/**
 * Confirm the code (`PATCH /api/auth/<kind>/verify-otp`): `value` becomes the sign-in phone or
 * email, proven, and the old one stops working. Other devices stay signed in.
 */
export function useVerifyContactCode(kind: ContactKind) {
  return useMutation({
    mutationFn: ({ code }: { code: string; value: string }) =>
      request(z.unknown(), {
        method: "PATCH",
        url: `/api/auth/${kind}/verify-otp`,
        data: { otp: code },
      }),
    onSuccess: (_, { value }) =>
      updateSessionUser(
        kind === "phone"
          ? { phone: value, phoneVerified: true }
          : { email: value, emailVerified: true },
      ),
  });
}

const savedProfileSchema = z.looseObject({
  dob: z.string().nullish(),
  gender: z.enum(genders).nullish(),
  street: z.string().nullish(),
  city: z.string().nullish(),
  state: z.string().nullish(),
});

/** `UpdatePatientBasicInfo`: the saved details, flat. */
const updatedPatientSchema = savedProfileSchema;

/**
 * Change the sex and address (`PATCH /api/patients/profile`; `/api/patients/update` is gone). The
 * signed-in patient's own: no `X-Acting-For`. The name, NIN and date of birth are locked in the
 * design. The reply fills in the Account tab, which has nothing else to read it from (see
 * `accountProfileQuery`).
 */
export function useUpdateDetails() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ gender, street, city, state }: DetailsValues) =>
      request(updatedPatientSchema, {
        method: "PATCH",
        url: "/api/patients/profile",
        data: { gender, street, city, state },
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
