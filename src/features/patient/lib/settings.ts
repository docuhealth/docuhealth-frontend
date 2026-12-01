import { z } from "zod";
import {
  type AccountProfile,
  type Activity,
  type AutoLock,
  type Device,
  type Gender,
  genders,
  type NotificationChannel,
  type NotificationTopic,
} from "@/features/patient/api/pending-settings";
import { formatDay, formatTime } from "@/lib/format";

/** The Settings page's tabs, in order. */
export const settingsTabs = ["account", "security", "notifications", "language"] as const;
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

type TopicRow = { title: string; text: string };

/**
 * The Notifications tab's cards, in the design's order (left column, then right). A row with no
 * `topic` is always on.
 */
export const notificationGroups: {
  title: string;
  rows: (TopicRow & { topic: NotificationTopic | null })[];
}[] = [
  {
    title: "Appointment",
    rows: [
      {
        topic: "appointmentReminders",
        title: "Appointment reminders",
        text: "A day and 2 hours before each visit",
      },
      {
        topic: "appointmentRescheduled",
        title: "Rescheduled appointments",
        text: "When a facility changes your time",
      },
      {
        topic: "appointmentCancelled",
        title: "Cancelled appointments",
        text: "When an appointment is cancelled",
      },
    ],
  },
  {
    title: "Billing & payment",
    rows: [
      { topic: "newBills", title: "New bills", text: "When a facility sends you a bill" },
      { topic: "refundUpdates", title: "Refund updates", text: "When a refund is processed" },
      { topic: "paymentReminders", title: "Payment reminders", text: "Before a bill is due" },
    ],
  },
  {
    title: "Account & security",
    rows: [
      { topic: null, title: "New device sign-ins", text: "Always on to keep you safe" },
      { topic: null, title: "Password changes", text: "Always on to keep you safe" },
      { topic: null, title: "Suspicious login attempts", text: "Always on to keep you safe" },
    ],
  },
  {
    title: "Medical record",
    rows: [
      { topic: "newRecords", title: "New medical records", text: "When a new record is added" },
      { topic: "labResults", title: "Lab results available", text: "When a lab result is ready" },
      { topic: "recordUpdates", title: "Record updates", text: "When a record is corrected" },
      {
        topic: "recordShared",
        title: "Record shared",
        text: "When someone views a record you shared",
      },
    ],
  },
];

export const notificationChannels: { key: NotificationChannel; label: string }[] = [
  { key: "push", label: "Push" },
  { key: "sms", label: "SMS" },
  { key: "email", label: "Email" },
];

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
});
export type DetailsValues = z.infer<typeof detailsSchema>;

/** Contact details: where the account's codes and messages go. */
export const contactSchema = z.object({
  email: z.email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^\+?\d[\d\s-]{6,}$/, "Enter a valid phone number"),
});
export type ContactValues = z.infer<typeof contactSchema>;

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
