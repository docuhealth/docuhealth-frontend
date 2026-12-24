import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { durationOf, frequencyOf } from "@/lib/clinical";
import { paginated, request } from "@/lib/api";
import { FRESH_LINKS, privateFiles } from "@/lib/private-files";
import { fullName, optionalText, text } from "@/lib/staff-profile";

// A patient's record shared with this staff member (the proxy, results and sharing handoff,
// 20 Dec): they enter the access code the patient gave them, then read what the patient shared,
// one kind at a time. Only doctors, nurses, pharmacists, lab scientists, radiologists and
// radiographers can be shared with; anyone else gets a refused code and an empty list. Every
// read of a shared record is written to the patient's access history, so a kind is read only
// when it's opened.

/** The kinds of record a share can hold, in the order their tabs show. */
const shareKinds = ["lab_results", "radiology_reports", "medications", "visit_summaries"] as const;
export type ShareKind = (typeof shareKinds)[number];

export const shareKindLabels: Record<ShareKind, string> = {
  lab_results: "Lab results",
  radiology_reports: "Radiology reports",
  medications: "Medications",
  visit_summaries: "Visit summaries",
};

/** `ReceivedRecordShare`: a share this staff member can read now. */
const receivedShareSchema = z
  .object({
    sqid: z.string(),
    patient_info: z.object({
      hin: z.string(),
      firstname: text,
      lastname: text,
      gender: optionalText,
      dob: optionalText,
    }),
    kinds: z.array(z.unknown()),
    ends_at: z.string().nullable(),
    reason: text,
  })
  .transform((share) => ({
    id: share.sqid,
    patient: {
      hin: share.patient_info.hin,
      name: fullName(share.patient_info.firstname, share.patient_info.lastname) || "Patient",
      gender: share.patient_info.gender,
      dob: share.patient_info.dob,
    },
    kinds: shareKinds.filter((kind) => share.kinds.includes(kind)),
    endsAt: share.ends_at,
    reason: share.reason || null,
  }));
export type ReceivedShare = z.output<typeof receivedShareSchema>;

const keys = {
  all: ["shared-records"] as const,
  received: () => [...keys.all, "received"] as const,
  records: (shareId: string, kind: ShareKind) => [...keys.all, "records", shareId, kind] as const,
};

/**
 * The shares this staff member can read now, newest accepted first. TODO(api): reads the first
 * 100.
 */
export const receivedSharesQuery = () =>
  queryOptions({
    queryKey: keys.received(),
    queryFn: () =>
      request(paginated(receivedShareSchema), {
        url: "/api/patients/shares/received",
        params: { page: 1, size: 100 },
      }),
    select: (page) => page.items,
  });

/**
 * Enter the access code a patient gave (dashes, spaces and case don't matter). A refused code
 * always gets the same answer, whatever the reason.
 */
export function useAcceptShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      request(receivedShareSchema, {
        method: "POST",
        url: "/api/patients/shares/accept",
        data: { code },
      }),
    onSuccess: (share) => {
      // Shown at once, so opening it doesn't wait for the list to load again.
      queryClient.setQueryData<{ total: number; items: ReceivedShare[] }>(keys.received(), (old) =>
        old
          ? {
              total: old.total + 1,
              items: [share, ...old.items.filter((each) => each.id !== share.id)],
            }
          : old,
      );
      return queryClient.invalidateQueries({ queryKey: keys.received() });
    },
  });
}

/** A list of text, or one text (some replies send either). */
const lines = z
  .union([z.array(z.unknown()), z.string(), z.null()])
  .optional()
  .transform((value) =>
    (Array.isArray(value) ? value : value ? [value] : [])
      .map((line) => (typeof line === "string" ? line.trim() : ""))
      .filter(Boolean),
  );

const staffName = z
  .object({ firstname: text, lastname: text })
  .nullish()
  .transform((staff) => (staff ? fullName(staff.firstname, staff.lastname) || null : null));

const labResultSchema = z
  .object({
    parameters_info: z
      .array(
        z.object({
          parameter_info: z.object({
            name: text,
            unit: optionalText,
            ref_low: z.number().nullish(),
            ref_high: z.number().nullish(),
            ref_text: optionalText,
          }),
          value: z.unknown(),
        }),
      )
      .catch([]),
    interpretation: optionalText,
    clinical_correlation: optionalText,
    comments: optionalText,
    submitted_by_info: staffName,
  })
  .transform((result) => ({
    kind: "lab" as const,
    values: result.parameters_info.map(({ parameter_info: parameter, value }) => ({
      name: parameter.name,
      value: typeof value === "string" || typeof value === "number" ? String(value) : "—",
      unit: parameter.unit,
      range:
        parameter.ref_text ??
        (parameter.ref_low != null && parameter.ref_high != null
          ? `${parameter.ref_low} – ${parameter.ref_high}`
          : null),
    })),
    interpretation: result.interpretation,
    notes: [result.clinical_correlation, result.comments].filter(Boolean).join(" "),
    by: result.submitted_by_info,
  }));

const scanReportSchema = z
  .object({
    clinical_indication: optionalText,
    findings: lines,
    impression: lines,
    recommendation: lines,
    extra_comment: optionalText,
    reporter_name: optionalText,
    reporter_specialty: optionalText,
    reported_at: optionalText,
    attachments: z.unknown(),
  })
  .transform((report) => ({
    kind: "scan" as const,
    indication: report.clinical_indication,
    findings: report.findings,
    impression: report.impression,
    recommendation: report.recommendation,
    comment: report.extra_comment,
    by: [report.reporter_name, report.reporter_specialty].filter(Boolean).join(", ") || null,
    reportedAt: report.reported_at,
    // TODO(api): a shared report doesn't say which scan it is.
    files: privateFiles(report.attachments, "file", "Radiology report"),
  }));

const drugSchema = z
  .object({
    name: text,
    strength: optionalText,
    route: optionalText,
    dose_form: optionalText,
    quantity: z.number().nullish(),
    unit: optionalText,
    frequency: optionalText,
    duration: z
      .object({ value: z.number().nullable(), rate: z.string().nullable() })
      .nullish()
      .catch(null),
  })
  .transform((drug) => ({
    kind: "drug" as const,
    name: [drug.name, drug.strength].filter(Boolean).join(" ") || "Medicine",
    /** "1 tablet · Once daily · 30 days · oral". */
    how: [
      drug.quantity != null
        ? [drug.quantity, drug.unit ?? drug.dose_form].filter(Boolean).join(" ")
        : null,
      frequencyOf(drug.frequency),
      drug.duration?.value != null && drug.duration.rate
        ? durationOf({ value: drug.duration.value, rate: drug.duration.rate })
        : null,
      drug.route,
    ]
      .filter(Boolean)
      .join(" · "),
  }));

const noteSchema = z
  .object({
    staff_info: staffName,
    chief_complaint: optionalText,
    history_of_complain: optionalText,
    primary_diagnosis: optionalText,
    differential_diagnosis: optionalText,
    treatment_plan: z.unknown(),
    care_instructions: z.unknown(),
    patient_education: optionalText,
  })
  .transform((note) => ({
    kind: "note" as const,
    by: note.staff_info,
    complaint: note.chief_complaint,
    history: note.history_of_complain,
    diagnosis: note.primary_diagnosis,
    differential: note.differential_diagnosis,
    plan: textLines(note.treatment_plan),
    instructions: textLines(note.care_instructions),
    education: note.patient_education,
  }));

const dischargeSchema = z
  .object({
    follow_up_clinic: optionalText,
    follow_up_date: optionalText,
    follow_up_time: optionalText,
    follow_up_instructions: optionalText,
    discharged_by_info: staffName,
  })
  .transform((form) => ({
    kind: "discharge" as const,
    clinic: form.follow_up_clinic,
    date: form.follow_up_date,
    time: form.follow_up_time?.slice(0, 5) ?? null,
    instructions: form.follow_up_instructions,
    by: form.discharged_by_info,
  }));

/**
 * The note form's lists (treatment plan, care instructions) as lines of text: they're stored as
 * the form wrote them, so plain text, a list of text, or objects with a text field.
 */
function textLines(value: unknown): string[] {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  return items.flatMap((item) => {
    if (typeof item === "string") return item.trim() ? [item.trim()] : [];
    if (item && typeof item === "object") {
      const found = Object.values(item).find(
        (field): field is string => typeof field === "string" && !!field.trim(),
      );
      return found ? [found.trim()] : [];
    }
    return [];
  });
}

const parsers = {
  lab_test_result: labResultSchema,
  scan_result: scanReportSchema,
  drug_record: drugSchema,
  soap_note: noteSchema,
  doctor_discharge_form: dischargeSchema,
} as const;

/** One entry of a shared record: when, where, and the record in the shape its type has. */
const sharedEntrySchema = z
  .object({
    sqid: z.string(),
    record_type: z.string(),
    created_at: z.string(),
    hospital_info: z.object({ name: text }).nullish(),
    record: z.unknown(),
  })
  .transform((entry) => {
    const parser = parsers[entry.record_type as keyof typeof parsers] as z.ZodType | undefined;
    const parsed = parser && entry.record ? parser.safeParse(entry.record) : null;
    return {
      id: entry.sqid,
      at: entry.created_at,
      facility: entry.hospital_info?.name || null,
      // A record that's gone, or of a type the app doesn't know yet, is left out.
      record: parsed?.success ? (parsed.data as SharedRecord) : null,
    };
  });

export type SharedRecord =
  | z.output<typeof labResultSchema>
  | z.output<typeof scanReportSchema>
  | z.output<typeof drugSchema>
  | z.output<typeof noteSchema>
  | z.output<typeof dischargeSchema>;
export type SharedEntry = z.output<typeof sharedEntrySchema>;

/**
 * One kind of a shared record, newest first. Each read is logged in the patient's access
 * history. A 404 means the share ended, was stopped, or no longer holds this kind.
 * TODO(api): reads the newest 50.
 */
export const sharedRecordsQuery = (shareId: string, kind: ShareKind) =>
  queryOptions({
    queryKey: keys.records(shareId, kind),
    queryFn: () =>
      request(paginated(sharedEntrySchema), {
        url: `/api/records/shared/${encodeURIComponent(shareId)}`,
        params: { kind, page: 1, size: 50 },
      }),
    select: (page) => page.items.filter((entry) => entry.record),
    // Reads are written to the patient's history (once a day for each kind): don't read again on
    // focus or remount. Only scan images need it, as their links expire.
    staleTime: Infinity,
    ...(kind === "radiology_reports" && FRESH_LINKS),
    retry: false,
  });
