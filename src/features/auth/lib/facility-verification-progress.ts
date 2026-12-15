import type { FacilityApplicationSubmitted } from "@/features/auth/api/schemas";
import type { AdminDetailsValues } from "@/features/auth/lib/schemas";

// How far a facility's verification got, kept for this browser tab, so a refresh (after the
// network drops, say) carries on where it was. The API has no read for an application's progress,
// and confirming the email a second time is refused. Documents aren't kept: they're files.

export type VerificationStep = "admin" | "admin-otp" | "documents";

export type VerificationProgress = {
  appInfo: FacilityApplicationSubmitted | null;
  admin?: AdminDetailsValues;
  step: VerificationStep;
};

const key = (application: string) => `docuhealth.facility-verification.${application}`;

export function loadProgress(application: string): VerificationProgress | null {
  try {
    const saved = sessionStorage.getItem(key(application));
    return saved ? (JSON.parse(saved) as VerificationProgress) : null;
  } catch {
    return null;
  }
}

export function saveProgress(application: string, progress: VerificationProgress) {
  try {
    sessionStorage.setItem(key(application), JSON.stringify(progress));
  } catch {
    // Storage blocked: a refresh then starts from the admin's details again.
  }
}

export function clearProgress(application: string) {
  try {
    sessionStorage.removeItem(key(application));
  } catch {
    // Nothing kept.
  }
}

/**
 * Where an application already is, from the API's refusal to confirm its email again ("This
 * application is email_verified, not submitted."): `email_verified` means carry on, `in_review`
 * means it was already sent in. Null for any other error.
 */
export function stageFromRefusal(message: string): "email_verified" | "in_review" | null {
  if (/\bemail_verified\b/.test(message)) return "email_verified";
  if (/\bin_review\b/.test(message)) return "in_review";
  return null;
}
