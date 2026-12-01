import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): the patient's Settings screens the API has nothing for yet. docs/api/openapi.json has
// no list of signed-in devices (sessions), no sign-in activity, no way to sign out another device
// or every other device (only `POST /api/auth/logout`, for this browser), no notification or
// language preferences, and nothing for Face ID / fingerprint, passkeys or auto-lock (those are
// the mobile app's; the web shows them as the design does). Changing the password and the name
// and phone are real (`account.ts`).
// On the mock dev server (`npm run dev`) all of this comes from src/mocks/patient-settings.ts and
// the actions work there; on staging and live the lists are empty, the settings show their
// defaults, and the actions fail with "… isn't available yet". When the endpoints land, point
// these at the real paths.

const PENDING = "/api/pending/patient/settings";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

/** An action on the mock server in dev; everywhere else it fails, saying `what` can't be done yet. */
function pendingAction<T extends z.ZodType>(schema: T, what: string, path: string, data: unknown) {
  if (!mocked()) return Promise.reject(new NotAvailableYetError(what));
  return request(schema, { method: "POST", url: `${PENDING}${path}`, data });
}

const settingsKeys = {
  all: ["patient", "pending", "settings"] as const,
  of: (what: string) => [...settingsKeys.all, what] as const,
};

const deviceSchema = z.object({
  id: z.string(),
  /** "iPhone 17". */
  name: z.string(),
  kind: z.enum(["phone", "tablet", "computer"]),
  /** "iPadOS 26.1". */
  system: z.string().nullable(),
  /** "Lagos". */
  location: z.string().nullable(),
  lastActiveAt: z.string(),
  /** The device this page is open on. */
  current: z.boolean(),
});
export type Device = z.output<typeof deviceSchema>;

/** Every device signed in to the account, this one included. */
export const devicesQuery = () =>
  queryOptions({
    queryKey: settingsKeys.of("devices"),
    queryFn: () => pendingRequest(z.array(deviceSchema), "/devices", []),
  });

const activitySchema = z.object({
  id: z.string(),
  kind: z.enum(["sign_in", "record_shared"]),
  at: z.string(),
  /** Not looked at yet (a sign-in the patient hasn't said was them). */
  isNew: z.boolean(),
  /** Who it was with, e.g. "Dr. John Doe" for a share. */
  by: z.string().nullable(),
  /** A sign-in's details. */
  signIn: z
    .object({
      /** The device it signed in, to sign it out again; `null` once it's gone. */
      deviceId: z.string().nullable(),
      /** "iPad". */
      device: z.string(),
      /** "iPadOS 26.1". */
      system: z.string().nullable(),
      /** "Lagos, Nigeria", approximately. */
      location: z.string().nullable(),
      /** "HIN + password". */
      method: z.string().nullable(),
      /** The app's version, e.g. "2.4.0". */
      appVersion: z.string().nullable(),
    })
    .nullable(),
});
export type Activity = z.output<typeof activitySchema>;

/** The latest things that happened on the account, newest first. */
export const activityQuery = () =>
  queryOptions({
    queryKey: settingsKeys.of("activity"),
    queryFn: () => pendingRequest(z.array(activitySchema), "/activity", []),
  });

export const autoLockChoices = ["immediately", "1m", "5m", "15m"] as const;
export type AutoLock = (typeof autoLockChoices)[number];

const securitySettingsSchema = z.object({
  /** Unlock the app with Face ID or a fingerprint. */
  biometrics: z.boolean(),
  /** Sign in with a passkey, without a password. */
  passkey: z.boolean(),
  autoLock: z.enum(autoLockChoices),
});
export type SecuritySettings = z.output<typeof securitySettingsSchema>;

/** What shows until the saved choices load, and off the mock server. */
export const defaultSecuritySettings: SecuritySettings = {
  biometrics: false,
  passkey: false,
  autoLock: "5m",
};

/** The app's sign-in choices. TODO(api): the mobile app's; nothing stores them yet. */
export const securitySettingsQuery = () =>
  queryOptions({
    queryKey: settingsKeys.of("security"),
    queryFn: () => pendingRequest(securitySettingsSchema, "/security", defaultSecuritySettings),
  });

/** What the patient can be told about. Account & security alerts are always on. */
export const notificationTopics = [
  "appointmentReminders",
  "appointmentRescheduled",
  "appointmentCancelled",
  "newBills",
  "refundUpdates",
  "paymentReminders",
  "newRecords",
  "labResults",
  "recordUpdates",
  "recordShared",
] as const;
export type NotificationTopic = (typeof notificationTopics)[number];

const channelsSchema = z.object({ push: z.boolean(), sms: z.boolean(), email: z.boolean() });
export type NotificationChannel = keyof z.output<typeof channelsSchema>;

const notificationSettingsSchema = z.object({
  /** How notifications reach the patient. */
  channels: channelsSchema,
  /** Which topics they want, by `notificationTopics`. */
  topics: z.record(z.enum(notificationTopics), z.boolean()),
});
export type NotificationSettings = z.output<typeof notificationSettingsSchema>;

/** What shows until the saved choices load, and off the mock server: everything on. */
export const defaultNotificationSettings: NotificationSettings = {
  channels: { push: true, sms: true, email: true },
  topics: Object.fromEntries(notificationTopics.map((topic) => [topic, true])) as Record<
    NotificationTopic,
    boolean
  >,
};

/** How, and about what, the patient is notified. */
export const notificationSettingsQuery = () =>
  queryOptions({
    queryKey: settingsKeys.of("notifications"),
    queryFn: () =>
      pendingRequest(notificationSettingsSchema, "/notifications", defaultNotificationSettings),
  });

/** Save the sign-in choices. */
export function useSaveSecuritySettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: SecuritySettings) =>
      pendingAction(securitySettingsSchema, "Changing sign-in settings", "/security", settings),
    onSuccess: (saved) => queryClient.setQueryData(settingsKeys.of("security"), saved),
  });
}

/** Save the notification choices. */
export function useSaveNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: NotificationSettings) =>
      pendingAction(
        notificationSettingsSchema,
        "Changing notification settings",
        "/notifications",
        settings,
      ),
    onSuccess: (saved) => queryClient.setQueryData(settingsKeys.of("notifications"), saved),
  });
}

/** Sign one of the other devices out; it needs the HIN and password to sign in again. */
export function useSignOutDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      pendingAction(
        z.unknown(),
        "Signing out a device",
        `/devices/${encodeURIComponent(id)}/sign-out`,
        {},
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.all }),
  });
}

/** Sign out every device but this one. */
export function useSignOutOtherDevices() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      pendingAction(z.unknown(), "Signing out other devices", "/devices/sign-out-others", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.all }),
  });
}

/** "Yes, it was me": the sign-in is no longer new. */
export function useConfirmSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      pendingAction(
        z.unknown(),
        "Confirming a sign-in",
        `/activity/${encodeURIComponent(id)}/confirm`,
        {},
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.of("activity") }),
  });
}

export const genders = ["male", "female", "other", "unknown"] as const;
export type Gender = (typeof genders)[number];

const accountProfileSchema = z.object({
  /** The NIN's last four digits; the rest is never shown. */
  ninLastFour: z.string().nullable(),
  ninVerified: z.boolean(),
  /** "1990-05-14". */
  dob: z.string().nullable(),
  gender: z.enum(genders).nullable(),
  street: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  photoUrl: z.string().nullable(),
});
export type AccountProfile = z.output<typeof accountProfileSchema>;

const noProfile: AccountProfile = {
  ninLastFour: null,
  ninVerified: false,
  dob: null,
  gender: null,
  street: null,
  city: null,
  state: null,
  photoUrl: null,
};

/**
 * The Account tab's details beyond the session's name, email and phone. TODO(api): the patient
 * can change these (`PATCH /api/patients/update`, whose reply fills this in) but can't read them:
 * there's no `GET` of their own profile, NIN or photo. Off the mock server they're blank until a
 * save.
 */
export const accountProfileQuery = () =>
  queryOptions({
    queryKey: settingsKeys.of("profile"),
    queryFn: () => pendingRequest(accountProfileSchema, "/profile", noProfile),
  });

/**
 * A new profile photo. TODO(api): no profile photos for patients yet. On the mock server the
 * picked file shows until the page reloads.
 */
export function useUploadPhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) =>
      pendingAction(z.unknown(), "Changing your picture", "/profile/photo", {
        name: file.name,
        type: file.type,
        size: file.size,
      }),
    onSuccess: (_, file) =>
      queryClient.setQueryData(settingsKeys.of("profile"), (profile: AccountProfile | undefined) =>
        profile ? { ...profile, photoUrl: URL.createObjectURL(file) } : profile,
      ),
  });
}

/** Remove the profile photo. TODO(api): no profile photos for patients yet. */
export function useRemovePhoto() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      pendingAction(z.unknown(), "Removing your picture", "/profile/photo/remove", {}),
    onSuccess: () =>
      queryClient.setQueryData(settingsKeys.of("profile"), (profile: AccountProfile | undefined) =>
        profile ? { ...profile, photoUrl: null } : profile,
      ),
  });
}
