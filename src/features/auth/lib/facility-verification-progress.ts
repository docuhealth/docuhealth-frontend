import type { FacilityApplicationProgress } from "@/features/auth/api/schemas";
import type { AdminDetailsValues } from "@/features/auth/lib/schemas";

// How far a facility's verification got, kept for this browser tab, so a refresh (after the
// network drops, say) carries on where it was with what was typed. Where the application itself is
// comes from the API each time the link opens. Documents aren't kept: they're files.

export type VerificationStep = "admin" | "admin-otp" | "documents";

export type VerificationProgress = {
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
 * The step to open at. A step kept in this tab wins; otherwise an admin whose email is already
 * confirmed (from another tab or device) leaves only the address and documents.
 */
export function stepOf(
  application: FacilityApplicationProgress,
  saved: VerificationProgress | null,
): VerificationStep {
  if (saved && saved.step !== "admin") return saved.step;
  const adminConfirmed = application.parts.some(
    (part) => part.facility_type === application.facility_type && part.email_verified,
  );
  return adminConfirmed ? "documents" : "admin";
}
