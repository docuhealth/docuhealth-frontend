import { z } from "zod";
import type { UserSetting } from "@/features/patient/api/user-settings";
import {
  type AccountProfile,
  type Activity,
  type AutoLock,
  type Device,
  type Gender,
  genders,
} from "@/features/patient/api/pending-settings";
import { formatDay, formatTime } from "@/lib/format";
import { homeContactShape } from "@/lib/home-contact";
import { isNigerianMobile, NIGERIAN_MOBILE_MESSAGE } from "@/lib/phone";

/** The Settings page's tabs, in order. */
export const settingsTabs = [
  "account",
  "subscription",
  "security",
  "notifications",
  "language",
] as const;
export type SettingsTab = (typeof settingsTabs)[number];

/** The Auto-lock dialog's choices. */
export const autoLockLabels: Record<AutoLock, string> = {
  immediately: "Immediately",
  "1m": "After 1 minute",
  "5m": "After 5 minutes",
  "15m": "After 15 minutes",
};

/** The Auto-lock row's line: "After 5 minutes of inactivity". */
export function autoLockSummary(choice: AutoLock) {
  return choice === "immediately"
    ? "As soon as you leave the app"
    : `${autoLockLabels[choice]} of inactivity`;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "Today, 7:41 AM", "Yesterday, 6:02 PM", or before that the day: "28 Sep 2026". */
export function whenLabel(at: string, now = new Date()) {
  const date = new Date(at);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, now)) return `Today, ${formatTime(date)}`;
  if (sameDay(date, yesterday)) return `Yesterday, ${formatTime(date)}`;
  return formatDay(date);
}

const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

/** A device row's line: "Lagos · Active now" for this one, "Lagos · 28 Sep 2026" for another. */
export function deviceLine(device: Device, now = new Date()) {
  return joined(
    device.location,
    device.current ? "Active now" : whenLabel(device.lastActiveAt, now),
  );
}

/** In the sign-out dialogs: "Lagos · Last active 28 Sep 2026". */
export function deviceLastActive(device: Device, now = new Date()) {
  return joined(device.location, `Last active ${whenLabel(device.lastActiveAt, now)}`);
}

/** Every signed-in device except this one. */
export const otherDevices = (devices: Device[]) => devices.filter((device) => !device.current);

/** "New sign-in on iPad" (until the patient says it was them), "Record shared". */
export function activityTitle(activity: Activity) {
  if (activity.kind === "record_shared") return "Record shared";
  const device = activity.signIn?.device ?? "a new device";
  return activity.isNew ? `New sign-in on ${device}` : `Sign-in on ${device}`;
}

/** "Today, 7:41 AM · Lagos" for a sign-in, "28 Sep 2026 · Dr. John Doe" for a share. */
export function activityLine(activity: Activity, now = new Date()) {
  const where = activity.signIn?.location?.split(",")[0];
  return joined(whenLabel(activity.at, now), activity.kind === "sign_in" ? where : activity.by);
}

/** The sign-in dialog's DETAILS rows. */
export function signInDetails(activity: Activity, now = new Date()): [string, string | null][] {
  const signIn = activity.signIn;
  return [
    ["Device", signIn ? joined(signIn.device, signIn.system) : null],
    ["Location", signIn?.location ? `${signIn.location} (approx.)` : null],
    ["Time", whenLabel(activity.at, now)],
    ["Signed in with", signIn?.method ?? null],
    ["App version", signIn?.appVersion ?? null],
  ];
}

/** The Push switch: off, no push reaches any of this account's browsers or phones. */
export const PUSH_SETTING = "notifications.channel.push";

/**
 * Stored by the API but doing nothing yet (no email or SMS notifications exist): not shown, as
 * the notifications handoff allows (design change 4).
 */
const HIDDEN_SETTINGS = new Set(["notifications.channel.email", "notifications.channel.sms"]);

const EVENT_PREFIX = "notifications.event.";

/** The switches the API has, in the design's cards. Any other event switch goes under "Other". */
const eventRows: Record<string, { group: string; title: string; text: string }> = {
  appointment_rescheduled: {
    group: "Appointment",
    title: "Rescheduled appointments",
    text: "When a facility changes your time",
  },
  appointment_cancelled: {
    group: "Appointment",
    title: "Cancelled appointments",
    text: "When a facility cancels an appointment",
  },
  new_medical_record: {
    group: "Medical record",
    title: "New medical records",
    text: "Consultation notes, discharge summaries and prescriptions",
  },
  diagnostic_result_ready: {
    group: "Medical record",
    title: "Diagnostic results available",
    text: "When a lab or scan result is ready",
  },
  record_updated: {
    group: "Medical record",
    title: "Record updates",
    text: "When a note is added to a record",
  },
};

export type NotificationSwitch = { key: string; title: string; text: string; on: boolean };

/**
 * The Notifications tab, from `GET /api/auth/settings`: the Push switch, then a card per group of
 * event switches. A row in the designs with no key in the API (reminders, bills, refunds,
 * security alerts) isn't shown.
 */
export function notificationSwitches(settings: UserSetting[]) {
  const isOn = (setting: UserSetting) => setting.value === true;
  const push = settings.find((setting) => setting.key === PUSH_SETTING);
  const groups = new Map<string, NotificationSwitch[]>();
  for (const setting of settings) {
    if (!setting.key.startsWith(EVENT_PREFIX) || HIDDEN_SETTINGS.has(setting.key)) continue;
    const event = setting.key.slice(EVENT_PREFIX.length);
    const known = eventRows[event];
    const group = known?.group ?? "Other";
    const row = {
      key: setting.key,
      title: known?.title ?? sentenceCase(event),
      text: known?.text ?? "",
      on: isOn(setting),
    };
    groups.set(group, [...(groups.get(group) ?? []), row]);
  }
  const order = ["Appointment", "Medical record", "Other"];
  return {
    push: push ? { key: push.key, on: isOn(push) } : null,
    groups: [...groups]
      .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
      .map(([title, rows]) => ({
        title,
        rows: rows.toSorted(
          (a, b) =>
            Object.keys(eventRows).indexOf(a.key.slice(EVENT_PREFIX.length)) -
            Object.keys(eventRows).indexOf(b.key.slice(EVENT_PREFIX.length)),
        ),
      })),
  };
}

const sentenceCase = (key: string) => {
  const words = key.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** "•••• ••• 4821": only a NIN's last four digits are ever shown. */
export const maskedNin = (lastFour: string) => `•••• ••• ${lastFour}`;

export const genderLabels: Record<Gender, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
  unknown: "Prefer not to say",
};

/** "12 Admiralty Way, Lekki, Lagos", or `null` with no part of it. */
export function addressLine(profile: Pick<AccountProfile, "street" | "city" | "state">) {
  return [profile.street, profile.city, profile.state].filter(Boolean).join(", ") || null;
}

/** "14 May 1990", from the API's "1990-05-14" (a date, not a moment, so read as local). */
export const formatBirthDate = (dob: string) => formatDay(new Date(`${dob}T00:00:00`));

const required = (message: string) => z.string().trim().min(1, message);

/** Edit details: the sex and address (the name, NIN and date of birth are locked). */
export const detailsSchema = z.object({
  gender: z.enum(genders, { error: "Choose your sex" }),
  street: required("Enter your street address").max(120, "Keep this to 120 characters"),
  city: required("Enter your city or town").max(20, "Keep this to 20 characters"),
  state: required("Choose your state"),
  /** Who to call in an emergency (16 Dec handoff): any country, never texted, can't be cleared. */
  emergencyName: homeContactShape.emergencyName,
  emergencyPhone: homeContactShape.emergencyPhone,
});

/** Only the details that differ from `initial`, so locked or untouched ones aren't sent. */
export function changedDetails(values: DetailsValues, initial: Partial<DetailsValues>) {
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => initial[key as keyof DetailsValues] !== value),
  ) as Partial<DetailsValues>;
}
export type DetailsValues = z.infer<typeof detailsSchema>;

/**
 * Changing (or verifying) the sign-in phone or email: the new one and the account's password. A
 * phone must be Nigerian (the code is texted).
 */
export const contactChangeSchemas = {
  phone: z.object({
    value: z.string().trim().refine(isNigerianMobile, NIGERIAN_MOBILE_MESSAGE),
    password: z.string().min(1, "Enter your password"),
  }),
  email: z.object({
    value: z.email("Enter a valid email address"),
    password: z.string().min(1, "Enter your password"),
  }),
};
export type ContactChangeValues = z.infer<typeof contactChangeSchemas.phone>;

/** The Change password checklist, ticked as the new password is typed. */
export function passwordChecks({
  newPassword,
  confirmPassword,
}: Pick<PasswordValues, "newPassword" | "confirmPassword">) {
  return [
    { label: "At least 8 characters", met: newPassword.length >= 8 },
    { label: "Includes a number", met: /\d/.test(newPassword) },
    { label: "Includes a symbol (e.g. ! @ #)", met: /[^A-Za-z0-9\s]/.test(newPassword) },
    { label: "Passwords match", met: !!newPassword && newPassword === confirmPassword },
  ];
}

/** Changing the password, from Account or when securing the account. */
export const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z
      .string()
      .min(8, "Use at least 8 characters")
      .regex(/\d/, "Include a number")
      .regex(/[^A-Za-z0-9\s]/, "Include a symbol, e.g. ! @ #"),
    confirmPassword: z.string(),
  })
  .refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine(({ currentPassword, newPassword }) => currentPassword !== newPassword, {
    message: "Choose a password different from your current one",
    path: ["newPassword"],
  });
export type PasswordValues = z.infer<typeof passwordSchema>;

/** The Language tab's choices: the app's own language (the browser's), or a version of English. */
const languageChoices = ["app", "en-US", "en-GB"] as const;
export type LanguageChoice = (typeof languageChoices)[number];

const LANGUAGE_KEY = "docuhealth.language";

/**
 * The language chosen on this browser. TODO(api): no language preference in the API, so it's kept
 * here only; nothing is translated yet either.
 */
export function savedLanguage(): LanguageChoice {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return languageChoices.find((choice) => choice === saved) ?? "app";
  } catch {
    return "app";
  }
}

/** Keep the choice on this browser; `false` when storage is blocked. */
export function saveLanguage(choice: LanguageChoice) {
  try {
    localStorage.setItem(LANGUAGE_KEY, choice);
    return true;
  } catch {
    return false;
  }
}
