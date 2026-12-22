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
  emergency_contact_name: z.string().nullish(),
  emergency_contact_phone: z.string().nullish(),
});

/** `UpdatePatientBasicInfo`: the saved details, flat. */
const updatedPatientSchema = savedProfileSchema;

/**
 * Change the details (`PATCH /api/patients/profile`), sending only what changed. The signed-in
 * patient's own: no `X-Acting-For`. Once the NIN is verified the names, date of birth and sex are
 * locked (a changed one is a 400 on it), so the dialog doesn't offer them. The API keeps the
 * emergency phone in `+234…` form. The reply fills in the Account tab.
 */
export function useUpdateDetails() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changed: Partial<DetailsValues>) =>
      request(updatedPatientSchema, {
        method: "PATCH",
        url: "/api/patients/profile",
        data: {
          gender: changed.gender,
          street: changed.street,
          city: changed.city,
          state: changed.state,
          emergency_contact_name: changed.emergencyName,
          emergency_contact_phone: changed.emergencyPhone,
        },
      }),
    onSuccess: (saved, changed) =>
      queryClient.setQueryData(
        accountProfileQuery().queryKey,
        (profile: AccountProfile | undefined) =>
          profile && {
            ...profile,
            ...changed,
            ...(saved?.dob && { dob: saved.dob }),
            ...(saved?.emergency_contact_phone && {
              emergencyPhone: saved.emergency_contact_phone,
            }),
          },
      ),
  });
}

const pictureSchema = z.looseObject({ profile_image: z.string().nullish() });

/** Put the new photo in the Account tab (`null` once removed). */
function setPhoto(queryClient: ReturnType<typeof useQueryClient>, photoUrl: string | null) {
  queryClient.setQueryData(accountProfileQuery().queryKey, (profile: AccountProfile | undefined) =>
    profile ? { ...profile, photoUrl } : profile,
  );
}

/**
 * A new profile photo (`PUT /api/patients/profile/picture`, multipart `profile_image`): a JPEG,
 * PNG, WebP or HEIC up to 5 MB, judged by its contents (anything else is a 400 on
 * `profile_image`). The reply is its public URL.
 */
export function useUploadPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: Blob) => {
      const data = new FormData();
      data.append("profile_image", file, file instanceof File ? file.name : "photo.jpg");
      return request(pictureSchema, {
        method: "PUT",
        url: "/api/patients/profile/picture",
        data,
        headers: { "Content-Type": "multipart/form-data" },
      });
    },
    onSuccess: (saved) => setPhoto(queryClient, saved.profile_image ?? null),
  });
}

/** Remove the profile photo (`DELETE /api/patients/profile/picture`); initials show instead. */
export function useRemovePhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      request(pictureSchema, { method: "DELETE", url: "/api/patients/profile/picture" }),
    onSuccess: () => setPhoto(queryClient, null),
  });
}

/**
 * Close the signed-in patient's own account for good (`DELETE /api/patients/delete`, 22 Dec
 * handoff). Nothing changes on an error: a wrong password (400 on `password`), the only guardian
 * of a dependant (400 `sole_guardian`), or Paystack refusing to stop their plan (502
 * `subscription_cancel_refused`).
 */
export function useDeleteAccount() {
  return useMutation({
    mutationFn: (password: string) =>
      request(z.unknown(), {
        method: "DELETE",
        url: "/api/patients/delete",
        data: { password },
      }),
  });
}
