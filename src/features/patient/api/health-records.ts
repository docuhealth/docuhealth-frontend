import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { paginated, request } from "@/lib/api";
import { FRESH_LINKS } from "@/lib/private-files";
import { frequencyOf, personSchema } from "@/lib/clinical";

// The patient's health records (05b handoff): allergies, blood group, genotype, conditions, the
// Health page's summary, uploaded documents and care plans. Every read takes `X-Acting-For`, so a
// guardian or a proxy with "view" sees the person they act for; uploading and deleting documents
// need "manage". A row the patient added has `report_source: "patient"`; once a nurse or doctor
// touches it `can_edit` turns false. A row is "Unverified" until a doctor confirms it, and a row
// a doctor refuted ("ruled out") stays off the main tiles.

const PAGE = { page: 1, size: 100 } as const;

const healthKeys = {
  all: ["patient", "health"] as const,
  of: (what: string, ...rest: string[]) => [...healthKeys.all, what, ...rest] as const,
};

const facilityName = z
  .object({ name: z.string() })
  .nullish()
  .transform((facility) => facility?.name.trim() || null);

const verificationSchema = z
  .enum(["unconfirmed", "presumed", "confirmed", "refuted"])
  .catch("unconfirmed");
export type Verification = z.output<typeof verificationSchema>;

const severitySchema = z.enum(["mild", "moderate", "severe"]).nullable().catch(null);
export type Severity = NonNullable<z.output<typeof severitySchema>>;

const optionalText = z
  .string()
  .nullish()
  .transform((value) => value?.trim() || null);

/** What every recorded row has: who added it, where, when, and whether a doctor confirmed it. */
const rowFields = {
  sqid: z.string(),
  verification_status: verificationSchema,
  report_source: z.enum(["patient", "clinical_authority"]).catch("clinical_authority"),
  facility_info: facilityName,
  verified_at: z.string().nullish(),
  created_at: z.string(),
  can_edit: z.boolean().catch(false),
  // Only on the staff's reads.
  recorded_by_info: personSchema.catch(null),
};

const rowOf = (row: {
  sqid: string;
  verification_status: Verification;
  report_source: "patient" | "clinical_authority";
  facility_info: string | null;
  verified_at?: string | null;
  created_at: string;
  can_edit: boolean;
  recorded_by_info?: string | null;
}) => ({
  id: row.sqid,
  verification: row.verification_status,
  /** A doctor confirmed it; anything else shows "Unverified". */
  verified: row.verification_status === "confirmed",
  /** The patient (or someone acting for them) added it, not a facility. */
  addedByPatient: row.report_source === "patient",
  facility: row.facility_info,
  at: row.created_at,
  verifiedAt: row.verified_at ?? null,
  /** Still the patient's to change: no nurse or doctor has touched it. */
  canEdit: row.can_edit,
  /** The nurse or doctor who recorded it, on the staff's reads. */
  recordedBy: row.recorded_by_info ?? null,
});

const allergyCategories = ["medication", "food", "environment", "biologic", "other"] as const;

/** `Allergy`. Active means the allergy still holds and no doctor ruled it out. */
export const allergySchema = z
  .object({
    ...rowFields,
    allergen: z.string(),
    category: z.enum(allergyCategories).catch("other"),
    reaction: optionalText,
    severity: severitySchema,
    clinical_status: z.enum(["active", "inactive", "resolved"]).catch("active"),
    onset_date: z.string().nullish(),
    notes: optionalText,
  })
  .transform((allergy) => ({
    ...rowOf(allergy),
    name: allergy.allergen,
    kind: allergy.category,
    reaction: allergy.reaction,
    severity: allergy.severity,
    refuted: allergy.verification_status === "refuted",
    status: allergy.clinical_status,
    active: allergy.clinical_status === "active" && allergy.verification_status !== "refuted",
    onset: allergy.onset_date ?? null,
    note: allergy.notes,
  }));
export type Allergy = z.output<typeof allergySchema>;

/** `BloodGroup`: "O+" and the like, one row per recording. */
export const bloodGroupSchema = z
  .object({
    ...rowFields,
    display: z.string(),
    blood_group: z.string().nullish(),
    rhesus: z.string().nullish(),
  })
  .transform((row) => ({
    ...rowOf(row),
    value: row.display,
    group: row.blood_group ?? null,
    rhesus: row.rhesus ?? null,
  }));

/** `Genotype`: "AA" and the like, one row per recording. */
export const genotypeSchema = z
  .object({ ...rowFields, genotype: z.string(), test_source: optionalText })
  .transform((row) => ({ ...rowOf(row), value: row.genotype, source: row.test_source }));
export type Recording = Omit<z.output<typeof bloodGroupSchema>, "group" | "rhesus"> & {
  source?: string | null;
};

/** `Condition`. Only a doctor ends one (resolved or in remission). */
export const conditionSchema = z
  .object({
    ...rowFields,
    name: z.string(),
    severity: severitySchema,
    body_site: optionalText,
    notes: optionalText,
    clinical_status: z.enum(["active", "resolved", "remission", "recurrence"]).catch("active"),
    onset_date: z.string().nullish(),
    abatement_date: z.string().nullish(),
  })
  .transform((condition) => ({
    ...rowOf(condition),
    name: condition.name,
    severity: condition.severity,
    bodySite: condition.body_site,
    note: condition.notes,
    status: condition.clinical_status,
    refuted: condition.verification_status === "refuted",
    /** Still going (a condition that came back counts), and not ruled out. */
    active:
      (condition.clinical_status === "active" || condition.clinical_status === "recurrence") &&
      condition.verification_status !== "refuted",
    onset: condition.onset_date ?? null,
    ended: condition.abatement_date ?? null,
  }));
export type Condition = z.output<typeof conditionSchema>;

/** `HealthSummary`: the Health page's tiles in one call. Unconfirmed rows are in it, flagged. */
const healthSummarySchema = z
  .object({
    blood_group: bloodGroupSchema.nullable(),
    genotype: genotypeSchema.nullable(),
    conditions: z.array(conditionSchema),
    conditions_count: z.number(),
    allergies: z.array(allergySchema),
    allergies_count: z.number(),
    worst_allergy_severity: severitySchema,
  })
  .transform((summary) => ({
    bloodGroup: summary.blood_group,
    genotype: summary.genotype,
    conditions: summary.conditions,
    activeConditions: summary.conditions_count,
    allergies: summary.allergies,
    activeAllergies: summary.allergies_count,
    worstAllergy: summary.worst_allergy_severity,
  }));

/** `PatientDocument`: a file the patient, or someone acting for them, uploaded. */
const documentSchema = z
  .object({
    sqid: z.string(),
    title: z.string(),
    /** Works for 15 minutes; null when the API couldn't make a link. */
    url: z.string().nullable(),
    content_type: z.string(),
    size: z.number(),
    uploaded_by_name: optionalText,
    uploaded_by_you: z.boolean().catch(false),
    created_at: z.string(),
  })
  .transform((document) => ({
    id: document.sqid,
    title: document.title,
    url: document.url,
    contentType: document.content_type,
    sizeBytes: document.size,
    uploadedBy: document.uploaded_by_you ? "you" : document.uploaded_by_name,
    addedAt: document.created_at,
  }));
export type UploadedDocument = z.output<typeof documentSchema>;

const carePlanStatuses = ["active", "on_hold", "completed", "revoked"] as const;

const goalSchema = z
  .object({
    sqid: z.string(),
    description: z.string(),
    target: optionalText,
    timeframe: optionalText,
    status: z
      .enum(["in_progress", "improving", "met", "partially_met", "not_met", "withdrawn"])
      .catch("in_progress"),
    last_evaluated_at: z.string().nullish(),
  })
  .transform((goal) => ({
    id: goal.sqid,
    description: goal.description,
    target: goal.target,
    timeframe: goal.timeframe,
    status: goal.status,
    lastCheckedAt: goal.last_evaluated_at ?? null,
  }));
export type CarePlanGoal = z.output<typeof goalSchema>;

const interventionSchema = z
  .object({
    sqid: z.string(),
    description: z.string(),
    frequency: z.string().nullish(),
    status: z
      .enum(["not_started", "in_progress", "completed", "discontinued"])
      .catch("in_progress"),
  })
  .transform((intervention) => ({
    id: intervention.sqid,
    description: intervention.description,
    frequency: frequencyOf(intervention.frequency),
    status: intervention.status,
  }));
export type CarePlanIntervention = z.output<typeof interventionSchema>;

const problemSchema = z
  .object({
    sqid: z.string(),
    description: z.string(),
    status: z.enum(["active", "resolved", "inactive"]).catch("active"),
    goals: z.array(goalSchema).catch([]),
    interventions: z.array(interventionSchema).catch([]),
  })
  .transform((problem) => ({
    id: problem.sqid,
    description: problem.description,
    status: problem.status,
    goals: problem.goals,
    interventions: problem.interventions,
  }));
export type CarePlanProblem = z.output<typeof problemSchema>;

const carePlanFields = {
  sqid: z.string(),
  name: z.string(),
  status: z.enum(carePlanStatuses).catch("active"),
  started_at: z.string(),
  ended_at: z.string().nullish(),
  hospital_info: facilityName,
};

/** `PatientCarePlanList` (the list has no problems; `PatientCarePlan` adds them). */
const carePlanSchema = z
  .object({ ...carePlanFields, problems: z.array(problemSchema).optional() })
  .transform((plan) => ({
    id: plan.sqid,
    name: plan.name,
    status: plan.status,
    startedAt: plan.started_at,
    endedAt: plan.ended_at ?? null,
    facility: plan.hospital_info,
    problems: plan.problems ?? [],
  }));
export type CarePlan = z.output<typeof carePlanSchema>;

const read = <T extends z.ZodType>(schema: T, url: string, params?: Record<string, unknown>) =>
  request(schema, { url, params, headers: actingHeaders() });

/** The Health page's summary: blood group, genotype, active conditions and allergies. */
export const healthSummaryQuery = () =>
  queryOptions({
    queryKey: healthKeys.of("summary"),
    queryFn: () => read(healthSummarySchema, "/api/patients/health-summary"),
  });

/** Every allergy recorded for the patient, ruled-out ones included. */
export const allergiesQuery = () =>
  queryOptions({
    queryKey: healthKeys.of("allergies"),
    queryFn: () => read(paginated(allergySchema), "/api/patients/allergies/mine", PAGE),
    select: (page) => page.items,
  });

/** The patient's conditions: active (including ones that came back) or past (ended, ruled out). */
export const conditionsQuery = (tab: "active" | "past") =>
  queryOptions({
    queryKey: healthKeys.of("conditions", tab),
    queryFn: () =>
      read(paginated(conditionSchema), "/api/patients/conditions/mine", { ...PAGE, tab }),
    select: (page) => page.items,
  });

/** One condition, whichever tab it's under. */
export const conditionQuery = (id: string) =>
  queryOptions({
    queryKey: healthKeys.of("condition", id),
    queryFn: () => read(conditionSchema, `/api/patients/conditions/mine/${encodeURIComponent(id)}`),
  });

/** Every blood group or genotype recorded, newest first: the tile's history. */
export const recordingsQuery = (kind: "blood-groups" | "genotypes") =>
  queryOptions({
    queryKey: healthKeys.of(kind),
    queryFn: (): Promise<{ items: Recording[]; total: number }> =>
      kind === "blood-groups"
        ? read(paginated(bloodGroupSchema), "/api/patients/blood-groups/mine", PAGE)
        : read(paginated(genotypeSchema), "/api/patients/genotypes/mine", PAGE),
    select: (page): Recording[] => page.items,
  });

/** The patient's uploaded files, newest first. */
export const uploadedDocumentsQuery = () =>
  queryOptions({
    queryKey: healthKeys.of("documents"),
    queryFn: () => read(paginated(documentSchema), "/api/patients/documents/mine", PAGE),
    ...FRESH_LINKS,
  });

/** The patient's care plans (without their problems). */
export const carePlansQuery = () =>
  queryOptions({
    queryKey: healthKeys.of("care-plans"),
    queryFn: () => read(paginated(carePlanSchema), "/api/records/care-plans/mine", PAGE),
    select: (page) => page.items,
  });

/** One care plan with its problems, goals and what's being done. */
export const carePlanQuery = (id: string) =>
  queryOptions({
    queryKey: healthKeys.of("care-plan", id),
    queryFn: () => read(carePlanSchema, `/api/records/care-plans/mine/${encodeURIComponent(id)}`),
  });

function useRefreshHealth() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: healthKeys.all });
}

/** The longest title a document can have. */
const MAX_TITLE = 100;

/** Upload a file (PDF, JPEG, PNG, WebP or HEIC, up to 10 MB), titled by its name. */
export function useUploadDocument() {
  const refresh = useRefreshHealth();
  return useMutation({
    mutationFn: (file: File) => {
      const data = new FormData();
      // "Insurance card.pdf" → "Insurance card".
      const title = file.name.replace(/\.[^.]+$/, "").trim() || file.name || "Document";
      data.append("title", title.slice(0, MAX_TITLE));
      data.append("file", file);
      return request(documentSchema, {
        method: "POST",
        url: "/api/patients/documents",
        data,
        // The client defaults to JSON; let the browser set the multipart boundary.
        headers: { "Content-Type": "multipart/form-data", ...actingHeaders() },
      });
    },
    onSuccess: refresh,
  });
}

/** Remove an uploaded file from the patient's documents. */
export function useDeleteDocument() {
  const refresh = useRefreshHealth();
  return useMutation({
    mutationFn: (id: string) =>
      request(z.unknown(), {
        method: "DELETE",
        url: `/api/patients/documents/${encodeURIComponent(id)}`,
        headers: actingHeaders(),
      }),
    onSuccess: refresh,
  });
}
