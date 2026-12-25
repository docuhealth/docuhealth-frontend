import { z } from "zod";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Unwraps the standard DocuHealth API envelope (`{ status, message, data }`) when present,
 * or parses the payload directly when unwrapped. A `data` that doesn't fit is an error: reading
 * the envelope as the payload instead would pass as an account with nothing in it.
 */
function unwrapEnvelope<TSchema extends z.ZodType>(schema: TSchema) {
  return z.preprocess(
    (reply) => (isRecord(reply) && isRecord(reply.data) ? reply.data : reply),
    schema,
  );
}

/** The API sends `null` for what it doesn't know: read as not being there. */
function withoutNulls<TSchema extends z.ZodType>(schema: TSchema) {
  return z.preprocess(
    (value) =>
      isRecord(value)
        ? Object.fromEntries(Object.entries(value).filter(([, field]) => field !== null))
        : value,
    schema,
  );
}

const nextStepSchema = z
  .enum(["nin_not_verified", "admin_details_required"])
  .nullable()
  .optional()
  .transform((val) => val ?? null);

/** An id or HIN the API may send as a string or a number; always a string here. */
const idText = z.union([z.string(), z.number()]).transform(String);

const actingAsContextSchema = withoutNulls(
  z.object({
    type: z.enum(["self", "facility_staff", "proxy"]).optional(),
    as: z.enum(["self", "dependant", "proxy"]).optional(),
    hin: idText.optional(),
    facility: z
      .object({
        id: idText,
        name: z.string().optional(),
        type: z.string(),
      })
      .optional(),
    facility_sqid: z.string().optional(),
    facility_type: z.string().optional(),
    staff_role: z.string().optional(),
    role: z.string().optional(),
    is_admin: z.boolean().optional(),
    patient_sqid: z.string().optional(),
  }),
);

const authUserPayloadSchema = withoutNulls(
  z.object({
    id: idText.optional(),
    sqid: z.string().optional(),
    firstname: z.string().optional(),
    lastname: z.string().optional(),
    name: z.string().optional(),
    email: z.string().nullable().optional(),
    phone_num: z.string().nullable().optional(),
    hin: z.union([z.string(), z.number()]).nullable().optional(),
    role: z.string().optional(),
  }),
);

// The session is the httpOnly cookies the reply sets; the body carries no token any more.
const loginPayloadCoreSchema = withoutNulls(
  z.object({
    acting_as: z.array(actingAsContextSchema).default([]),
    next_step: nextStepSchema,
    hin: z.union([z.string(), z.number()]).optional(),
    user: authUserPayloadSchema.optional(),
    /** Who signed in (login and `/me`, 26 Nov). Names are `""` when unknown (a DocuHealth admin,
     * or a hospital admin before first login): show the email then. */
    email: z.string().nullish(),
    firstname: z.string().nullish(),
    lastname: z.string().nullish(),
    /** A patient's sign-in phone (`+234…`), and whether each contact was proven with a code (16 Dec
     * handoff). Patients only. */
    phone: z.string().nullish(),
    phone_verified: z.boolean().nullish(),
    email_verified: z.boolean().nullish(),
    /** Only on a DocuHealth admin's login (`dhadmin`), which has no `acting_as` or `user`. */
    role: z.string().optional(),
  }),
);

export const loginResponseSchema = unwrapEnvelope(loginPayloadCoreSchema);
export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const messageResponseSchema = z
  .object({
    status: z.string().optional(),
    message: z.string().optional(),
    data: z.unknown().optional(),
  })
  .passthrough();

export const verifySignupCodeResponseSchema = unwrapEnvelope(
  z.object({
    signup_token: z.string(),
  }),
);

/** A right reset code: the reply sets a 5-minute access cookie and says nothing we need. */
/**
 * A right reset code answers with a `reset_pass` (one use, 10 minutes) that the new password is
 * sent with; no cookie or token is set. Read at the top of the reply or inside `data`.
 */
export const forgotPasswordVerifyResponseSchema = z
  .object({
    reset_pass: z.string().min(1).optional(),
    data: z
      .object({ reset_pass: z.string().min(1).optional() })
      .loose()
      .nullish(),
  })
  .loose()
  .transform((body, context) => {
    const resetPass = body.reset_pass ?? body.data?.reset_pass;
    if (!resetPass) {
      context.addIssue({ code: "custom", message: "The reply has no reset_pass." });
      return z.NEVER;
    }
    return { resetPass };
  });

const facilityTypeApiSchema = z.enum([
  "hospital",
  "laboratory",
  "radiology",
  "pharmacy",
  "observation",
]);
export type FacilityTypeApi = z.infer<typeof facilityTypeApiSchema>;

const staffRoleApiSchema = z.enum([
  "doctor",
  "nurse",
  "receptionist",
  "lab_scientist",
  "radiologist",
  "pharmacist",
]);
export type StaffRoleApi = z.infer<typeof staffRoleApiSchema>;

export const facilityApplicationSubmittedSchema = unwrapEnvelope(
  z.object({
    sqid: z.string(),
    facility_type: facilityTypeApiSchema,
    name: z.string(),
    official_email: z.string(),
    status: z.string(),
    created_at: z.string().optional(),
  }),
);

/**
 * `POST …/facility-applications/verify-email` (PR 300): the application, `status` saying where it
 * is, and the admins given so far (`parts`). The link can be opened again and again.
 */
export const facilityApplicationProgressSchema = unwrapEnvelope(
  z.object({
    sqid: z.string(),
    facility_type: facilityTypeApiSchema,
    name: z.string(),
    official_email: z.string(),
    status: z.string(),
    parts: z
      .array(
        z.object({
          facility_type: facilityTypeApiSchema,
          email: z.string().nullish(),
          email_verified: z.boolean().catch(false),
        }),
      )
      .catch([]),
  }),
);
export type FacilityApplicationProgress = z.infer<typeof facilityApplicationProgressSchema>;

export const applicationPartSavedSchema = unwrapEnvelope(
  z.object({
    facility_type: facilityTypeApiSchema,
    email: z.string().optional(),
    email_verified: z.boolean().optional(),
    firstname: z.string().optional(),
    lastname: z.string().optional(),
    role: staffRoleApiSchema.optional(),
    name: z.string().nullable().optional(),
    facility_email: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    street: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    state: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
  }),
);

export const facilityRegisteredSchema = unwrapEnvelope(
  z.object({
    sqid: z.string(),
    type: facilityTypeApiSchema.optional(),
    facility_type: facilityTypeApiSchema.optional(),
    name: z.string(),
    email: z.string().nullable().optional(),
    official_email: z.string().nullable().optional(),
    status: z.string().optional(),
    parts: z.string().optional(),
    code: z.string().optional(),
    is_verified: z.boolean().optional(),
    created_at: z.string().optional(),
  }),
);
