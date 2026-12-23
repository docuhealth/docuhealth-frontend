import { useMutation } from "@tanstack/react-query";
import {
  applicationPartSavedSchema,
  facilityApplicationProgressSchema,
  facilityApplicationSubmittedSchema,
  facilityRegisteredSchema,
  type FacilityTypeApi,
  forgotPasswordVerifyResponseSchema,
  type LoginResponse,
  loginResponseSchema,
  messageResponseSchema,
  type StaffRoleApi,
  verifySignupCodeResponseSchema,
} from "@/features/auth/api/schemas";
import { codeSentResponseSchema, request } from "@/lib/api";
import { fullTeenFlow } from "@/lib/own-login";
import {
  type AccountType,
  DOCUHEALTH_ADMIN_ROLE,
  type Session,
  SUPPORT_ROLE,
} from "@/stores/auth-store";

export function buildSessionFromLoginResponse(
  payload: LoginResponse,
  options: {
    accountType?: AccountType | null;
    identifier?: string;
    fallbackName?: string;
  } = {},
): Session {
  const firstStaffContext = payload.acting_as.find(
    (ctx) => ctx.type === "facility_staff" || Boolean(ctx.facility),
  );
  const isDocuHealthTeam = payload.role === DOCUHEALTH_ADMIN_ROLE || payload.role === SUPPORT_ROLE;
  const inferredAccountType: AccountType | undefined = isDocuHealthTeam
    ? undefined
    : (options.accountType ??
      // A staff login says "hospital" (an old hospital account) or "hospital_staff", even when
      // its facility list is empty because the membership has ended.
      (firstStaffContext || payload.role === "hospital" || payload.role === "hospital_staff"
        ? "staff"
        : "patient"));

  const email = payload.email || payload.user?.email || options.identifier || "";
  // The full name when either part is there, else the email (as the API asks).
  const fullName =
    [payload.firstname, payload.lastname].filter(Boolean).join(" ") ||
    payload.user?.name ||
    [payload.user?.firstname, payload.user?.lastname].filter(Boolean).join(" ") ||
    options.fallbackName ||
    email ||
    "DocuHealth User";

  const hinValue = payload.hin ?? payload.user?.hin;

  return {
    accountType: inferredAccountType,
    nextStep: payload.next_step,
    actingAs: payload.acting_as,
    user: {
      id: payload.user?.sqid ?? payload.user?.id ?? "me",
      name: fullName,
      email,
      role:
        firstStaffContext?.staff_role ??
        firstStaffContext?.role ??
        payload.user?.role ??
        payload.role ??
        inferredAccountType ??
        "member",
      hin: hinValue !== undefined && hinValue !== null ? String(hinValue) : null,
      phone: payload.phone ?? payload.user?.phone_num ?? null,
      phoneVerified: payload.phone_verified ?? undefined,
      emailVerified: payload.email_verified ?? undefined,
    },
  };
}

export interface LoginInput {
  identifier: string;
  password: string;
  account_type?: AccountType | null;
}

export function useLogin() {
  return useMutation({
    mutationFn: (data: LoginInput) =>
      request(loginResponseSchema, {
        method: "POST",
        url: "/api/auth/login",
        data,
      }),
  });
}

export function useVerifyOwnNin() {
  return useMutation({
    mutationFn: (data: { nin: string }) =>
      request(messageResponseSchema, {
        method: "POST",
        url: "/api/auth/nin/verify",
        data,
      }),
  });
}

export interface CompleteFirstLoginInput {
  firstname: string;
  lastname: string;
  phone_num: string;
  gender: "male" | "female";
  role: "doctor" | "nurse" | "receptionist";
}

export function useCompleteFirstLogin() {
  return useMutation({
    mutationFn: (data: CompleteFirstLoginInput) =>
      request(messageResponseSchema, {
        method: "POST",
        url: "/api/auth/first-login",
        data,
      }),
  });
}

export interface StartPatientSignupInput {
  firstname: string;
  lastname: string;
  middlename?: string;
  gender: "male" | "female";
  dob: string;
  /** Exactly one of `email` and `phone` (both, or neither, is a 400). */
  email?: string;
  phone?: string;
}

/** Step 1: the API texts or emails a code, and says where (masked) in `destination`. */
export function useStartPatientSignup() {
  return useMutation({
    mutationFn: (data: StartPatientSignupInput) =>
      request(codeSentResponseSchema, {
        method: "POST",
        url: "/api/auth/signup",
        data,
      }),
  });
}

export interface VerifyPatientSignupCodeInput {
  email?: string;
  phone?: string;
  code: string;
}

export function useVerifyPatientSignupCode() {
  return useMutation({
    mutationFn: (data: VerifyPatientSignupCodeInput) =>
      request(verifySignupCodeResponseSchema, {
        method: "POST",
        url: "/api/auth/signup/verify-code",
        data,
      }),
  });
}

export interface CompletePatientSignupInput {
  signup_token: string;
  nin: string;
  password: string;
  street: string;
  city: string;
  state: string;
  country: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
}

export function useCompletePatientSignup() {
  return useMutation({
    mutationFn: (data: CompletePatientSignupInput) =>
      request(loginResponseSchema, {
        method: "POST",
        url: "/api/auth/signup/complete",
        data,
      }),
  });
}

/**
 * A dependant finishes the login their guardian started (`signup/upgrade`): same patient, HIN and
 * records. Answers like login (cookies included), with the NIN asked for next. TODO(api): it
 * doesn't take `dob`, which is only sent on the mock dev server.
 */
export function useCompleteUpgrade() {
  return useMutation({
    mutationFn: ({ dob, ...data }: { signup_token: string; password: string; dob: string }) =>
      request(loginResponseSchema, {
        method: "POST",
        url: "/api/auth/signup/upgrade/complete",
        data: fullTeenFlow() ? { ...data, dob } : data,
      }),
  });
}

export interface SendOldSignupCodeInput {
  email: string;
  /** A DocuHealth link the API puts in the email. */
  verify_url?: string;
}

/**
 * Only for someone who started the old (v1) sign-up and never finished: emails a code to finish
 * it. The API answers the same 200 for any email, and a resend that comes too soon is a 429.
 */
export function useSendOldSignupCode() {
  return useMutation({
    mutationFn: (data: SendOldSignupCodeInput) =>
      request(messageResponseSchema, {
        method: "POST",
        url: "/api/auth/resend-otp",
        data,
      }),
  });
}

export interface VerifyOldSignupCodeInput {
  email: string;
  otp: string;
}

/**
 * Finishes an old (v1) sign-up with its emailed code. A wrong, expired or used code is a 400 on
 * `code`. The reply only echoes the email: it doesn't sign the person in.
 */
export function useVerifyOldSignupCode() {
  return useMutation({
    mutationFn: (data: VerifyOldSignupCodeInput) =>
      request(messageResponseSchema, {
        method: "POST",
        url: "/api/auth/signup/verify-otp",
        data,
      }),
  });
}

export interface ForgotPasswordInput {
  /** An email, or for a patient account a phone number in any common form. */
  identifier: string;
  account_type?: AccountType | null;
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (data: ForgotPasswordInput) =>
      request(messageResponseSchema, {
        method: "POST",
        url: "/api/auth/forgot-password",
        data,
      }),
  });
}

export interface VerifyForgotPasswordOtpInput {
  /** The same identifier and account type the code was asked for with. */
  identifier: string;
  otp: string;
  account_type?: AccountType | null;
}

export function useVerifyForgotPasswordOtp() {
  return useMutation({
    mutationFn: (data: VerifyForgotPasswordOtpInput) =>
      request(forgotPasswordVerifyResponseSchema, {
        method: "POST",
        url: "/api/auth/forgot-password/verify-otp",
        data,
      }),
  });
}

export interface ResetPasswordInput {
  /** From the verified code: works once, for 10 minutes. Nothing else is accepted in its place. */
  reset_pass: string;
  new_password: string;
}

/** Sets the new password. It signs the account out on every device, this one included. */
export function useResetPassword() {
  return useMutation({
    mutationFn: (data: ResetPasswordInput) =>
      request(messageResponseSchema, {
        method: "PATCH",
        url: "/api/auth/reset-password",
        data,
      }),
  });
}

export interface CreateFacilityApplicationInput {
  facility_type: FacilityTypeApi;
  name: string;
  official_email: string;
  phone?: string;
  message?: string;
  redirect_url: string;
}

export function useCreateFacilityApplication() {
  return useMutation({
    mutationFn: (data: CreateFacilityApplicationInput) =>
      request(facilityApplicationSubmittedSchema, {
        method: "POST",
        url: "/api/auth/facility-applications",
        data,
      }),
  });
}

export function useVerifyFacilityApplicationEmail() {
  return useMutation({
    mutationFn: (data: { application: string; token: string }) =>
      request(facilityApplicationProgressSchema, {
        method: "POST",
        url: "/api/auth/facility-applications/verify-email",
        data,
      }),
  });
}

interface FacilityPartDetailsInput {
  name: string;
  street: string;
  city: string;
  state: string;
  country: string;
  email: string;
  phone?: string;
}

export interface SetFacilityApplicationAdminInput {
  application: string;
  token: string;
  email: string;
  profile: {
    firstname: string;
    lastname: string;
    phone_num?: string;
    role: StaffRoleApi;
    specialization?: string;
    gender?: "male" | "female";
  };
  /** Only for an observation facility (`"laboratory"` or `"radiology"`). Omit for a single facility. */
  facility_type?: "laboratory" | "radiology";
  /** Only for an observation facility: that sub-unit's own name, address and contact details. */
  part?: FacilityPartDetailsInput;
}

export function useSetFacilityApplicationAdmin() {
  return useMutation({
    mutationFn: (data: SetFacilityApplicationAdminInput) =>
      request(applicationPartSavedSchema, {
        method: "POST",
        url: "/api/auth/facility-applications/admin",
        data,
      }),
  });
}

export interface VerifyFacilityApplicationAdminCodeInput {
  application: string;
  token: string;
  code: string;
  /** Only for an observation facility (`"laboratory"` or `"radiology"`). Omit for a single facility. */
  facility_type?: "laboratory" | "radiology";
}

export function useVerifyFacilityApplicationAdminCode() {
  return useMutation({
    mutationFn: (data: VerifyFacilityApplicationAdminCodeInput) =>
      request(applicationPartSavedSchema, {
        method: "POST",
        url: "/api/auth/facility-applications/admin/verify",
        data,
      }),
  });
}

export interface SubmitFacilityApplicationDocumentsInput {
  application: string;
  token: string;
  street: string;
  city: string;
  state: string;
  country: string;
  documents: File[];
}

export function useSubmitFacilityApplicationDocuments() {
  return useMutation({
    mutationFn: (input: SubmitFacilityApplicationDocumentsInput) => {
      const formData = new FormData();
      formData.append("application", input.application);
      formData.append("token", input.token);
      formData.append("street", input.street);
      formData.append("city", input.city);
      formData.append("state", input.state);
      formData.append("country", input.country);
      for (const file of input.documents) {
        formData.append("documents", file);
      }
      return request(facilityApplicationSubmittedSchema, {
        method: "POST",
        url: "/api/auth/facility-applications/documents",
        data: formData,
        headers: { "Content-Type": "multipart/form-data" },
      });
    },
  });
}

export interface RegisterFacilityByAgentInput {
  facility_type: FacilityTypeApi;
  name: string;
  official_email: string;
  phone?: string;
  street: string;
  city: string;
  state: string;
  country: string;
  login_url: string;
  admins: Array<{
    email: string;
    profile: {
      firstname: string;
      lastname: string;
      phone_num?: string;
      role: StaffRoleApi;
      specialization?: string;
      gender?: "male" | "female";
    };
    /** Only for an observation facility (`"laboratory"` or `"radiology"`). Omit for a single facility. */
    facility_type?: "laboratory" | "radiology";
    /** Only for an observation facility: that sub-unit's own name, address and contact details. */
    part?: FacilityPartDetailsInput;
  }>;
}

export function useRegisterFacilityByAgent() {
  return useMutation({
    mutationFn: (data: RegisterFacilityByAgentInput) =>
      request(facilityRegisteredSchema, {
        method: "POST",
        url: "/api/auth/facility-registrations",
        data,
      }),
  });
}
