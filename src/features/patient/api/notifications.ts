import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "@/lib/api";
import { fullName, optionalText, text } from "@/lib/staff-profile";
import { actingHeaders } from "@/features/patient/lib/acting-for";

// Patient notifications (backend notifications handoff, 8 Dec; PR #107): the in-app inbox
// (`/api/notifications`), the bell's count, marking read, registering this browser for pushes,
// and the five reads a notification opens (`…/mine/{sqid}`). Patients only: a staff account gets
// 403, so none of this is called outside the patient dashboard.

const notificationCategories = ["clinical", "appointments", "financial", "security"] as const;
export type NotificationCategory = (typeof notificationCategories)[number];

/** What a notification opens: the push's `type`, the inbox row's `target_type`. */
export const notificationTargets = [
  "appointment",
  "lab_result",
  "scan_result",
  "soap_note",
  "inpatient_discharge",
  "prescription",
  "billing",
  /** A proxy grant asked for, answered, changed, ended or left: opens Family & proxy. */
  "proxy_grant",
  // A health record staff added or a doctor reviewed (`record_updated`,
  // `health_record_reviewed`): allergies and conditions open their page, blood group and
  // genotype show here.
  "allergy",
  "condition",
  "blood_group",
  "genotype",
  /** A report the patient sent, taken into review or resolved: opens the report. */
  "support_ticket",
] as const;
export type NotificationTarget = (typeof notificationTargets)[number];

const dateTime = z.iso.datetime({ offset: true });

/** `NotificationRead`: one inbox row. */
const notificationSchema = z
  .object({
    sqid: z.string(),
    /** e.g. `lab_result_ready`; more will come, so any string is kept. */
    event: z.string(),
    category: z.enum(notificationCategories),
    title: z.string(),
    body: z.string(),
    // An unknown target opens nothing rather than failing the inbox.
    target_type: z.enum(notificationTargets).nullable().catch(null),
    target_id: z.string().nullish(),
    /** Whose record it's about: the signed-in patient, a dependant or someone they're proxy for. */
    patient_hin: z.string().nullish(),
    created_at: dateTime,
    read_at: dateTime.nullish(),
  })
  .transform((row) => ({
    id: row.sqid,
    event: row.event,
    category: row.category,
    /** "Test result available". */
    title: row.title,
    /** "Ada Obi: Full Blood Count from ABC Hospital is ready." (starts with the patient's name). */
    text: row.body,
    target: row.target_type,
    targetId: row.target_id || null,
    patientHin: row.patient_hin || null,
    at: row.created_at,
    read: !!row.read_at,
  }));
export type PatientNotification = z.output<typeof notificationSchema>;

const notificationPageSchema = z.object({
  count: z.number().int().nonnegative(),
  results: z.array(notificationSchema),
});

export const notificationKeys = {
  all: ["patient", "notifications"] as const,
  list: (category: NotificationCategory | "all") =>
    [...notificationKeys.all, "list", category] as const,
  unread: () => [...notificationKeys.all, "unread"] as const,
  target: (target: NotificationTarget, id: string, actingFor: string | null) =>
    [...notificationKeys.all, "target", target, id, actingFor ?? "own"] as const,
};

/** How many the inbox reads at once (the popover shows the first few, "View all" the rest). */
const NOTIFICATIONS_PAGE_SIZE = 50;

/** The newest notifications, of one category or all. */
export const notificationsQuery = (category: NotificationCategory | "all" = "all") =>
  queryOptions({
    queryKey: notificationKeys.list(category),
    queryFn: async () => {
      const { results } = await request(notificationPageSchema, {
        url: "/api/notifications",
        params: {
          size: NOTIFICATIONS_PAGE_SIZE,
          ...(category === "all" ? {} : { category }),
        },
      });
      return results;
    },
  });

/** How many are unread, for the bell's dot. */
export const unreadNotificationsQuery = () =>
  queryOptions({
    queryKey: notificationKeys.unread(),
    queryFn: () =>
      request(z.object({ unread: z.number().int().nonnegative() }), {
        url: "/api/notifications/unread-count",
      }).then(({ unread }) => unread),
  });

/** Mark one read (doing it twice is fine). */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    // Answers with the notification, whose `patientHin` says whose record it opens.
    mutationFn: (id: string) =>
      request(notificationSchema, {
        method: "POST",
        url: `/api/notifications/${encodeURIComponent(id)}/read`,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

/** "Mark all as read". */
export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => request(z.unknown(), { method: "POST", url: "/api/notifications/read-all" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

/**
 * Register this browser's Firebase token for pushes. Safe to repeat: a known token is switched
 * back on, and repeating it on every visit keeps the backend from switching an unseen browser
 * off after about 30 days. The web sends no `device_id`.
 */
export const registerPushDevice = (token: string) =>
  request(z.unknown(), {
    method: "POST",
    url: "/api/notifications/devices/register",
    data: { token, platform: "web" },
  });

/** Stop pushes to this browser: called before logging out, as it needs the session cookie. */
export const removePushDevice = (token: string) =>
  request(z.unknown(), {
    method: "POST",
    url: "/api/notifications/devices/remove",
    data: { token },
  });

// ---------------------------------------------------------------------------------------------
// What a notification opens: the four reads with a page of their own here, as titled rows. (An
// appointment opens the appointment's page; a prescription and a bill open their lists.)

export type NotificationRecord = {
  title: string;
  subtitle: string | null;
  status: string | null;
  sections: { label: string; text: string }[];
};

const person = z
  .object({ firstname: text, lastname: text, role: optionalText })
  .nullish()
  .catch(null)
  .transform((info) => {
    const name = info && fullName(info.firstname, info.lastname);
    if (!name) return null;
    return info.role === "doctor" ? `Dr. ${name}` : name;
  });

/** A string, or a list of strings (the SOAP note's lists), as text; empty → null. */
const lines = z
  .unknown()
  .transform((value) =>
    Array.isArray(value)
      ? value.filter((line): line is string => typeof line === "string" && !!line.trim()).join("\n")
      : typeof value === "string"
        ? value.trim()
        : "",
  )
  .transform((value) => value || null);

const rows = (pairs: [string, string | null | undefined][]) =>
  pairs.flatMap(([label, value]) => (value ? [{ label, text: value }] : []));

const sentence = (value: string | null | undefined) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ") : null;

const formatWhen = (value: string | null | undefined) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

/**
 * `LabTestOrderItemRead`: the test and its result. `result_info` is null until a doctor accepts
 * the result, whatever the order (19 Dec handoff): it says "Result pending" until then.
 */
const labResult = z
  .object({
    test_info: z.object({ name: text }),
    status: optionalText,
    specimen_collected_at: optionalText,
    result_info: z
      .object({
        interpretation: optionalText,
        comments: optionalText,
        parameters_info: z
          .array(
            z.object({
              value: z.union([z.string(), z.number()]).nullish(),
              parameter_info: z.object({ name: text, unit: optionalText }).nullish(),
            }),
          )
          .catch([]),
      })
      .nullish()
      .catch(null),
  })
  .transform((item): NotificationRecord => ({
    title: item.test_info.name,
    subtitle: item.specimen_collected_at
      ? `Sample taken ${formatWhen(item.specimen_collected_at)}`
      : null,
    status: item.result_info ? sentence(item.status) : "Result pending",
    sections: [
      ...(item.result_info
        ? []
        : [
            {
              label: "Result",
              text: "Your result shows here once your doctor has reviewed it.",
            },
          ]),
      ...(item.result_info?.parameters_info ?? []).flatMap(({ value, parameter_info }) =>
        parameter_info?.name && value != null && value !== ""
          ? [
              {
                label: parameter_info.name,
                text: parameter_info.unit ? `${value} ${parameter_info.unit}` : String(value),
              },
            ]
          : [],
      ),
      ...rows([
        ["Interpretation", item.result_info?.interpretation],
        ["Comments", item.result_info?.comments],
      ]),
    ],
  }));

/** `ScanOrderItemWithResultRead`: the scan and its report (filled once a doctor approved it). */
const scanResult = z
  .object({
    scan_info: z.object({ name: text }),
    status: optionalText,
    result_info: z
      .object({
        clinical_indication: optionalText,
        findings: lines,
        impression: lines,
        recommendation: lines,
        extra_comment: optionalText,
        reporter_name: optionalText,
        reported_at: optionalText,
      })
      .nullish()
      .catch(null),
  })
  .transform((item): NotificationRecord => ({
    title: item.scan_info.name,
    subtitle:
      [
        item.result_info?.reporter_name && `Reported by ${item.result_info.reporter_name}`,
        formatWhen(item.result_info?.reported_at),
      ]
        .filter(Boolean)
        .join(" · ") || null,
    status: sentence(item.status),
    sections: rows([
      ["Clinical indication", item.result_info?.clinical_indication],
      ["Findings", item.result_info?.findings],
      ["Impression", item.result_info?.impression],
      ["Recommendation", item.result_info?.recommendation],
      ["Comment", item.result_info?.extra_comment],
    ]),
  }));

/** `SoapNoteRead`: the consultation note, with any notes added to it (each by `sqid`). */
const soapNote = z
  .object({
    created_at: optionalText,
    staff_info: person,
    hospital_info: z.object({ name: text }).nullish().catch(null),
    chief_complaint: optionalText,
    history_of_complain: optionalText,
    primary_diagnosis: optionalText,
    differential_diagnosis: optionalText,
    treatment_plan: lines,
    care_instructions: lines,
    patient_education: optionalText,
    additional_notes: z
      .array(z.object({ sqid: z.string(), note: optionalText, created_at: optionalText }))
      .nullish()
      .catch([]),
  })
  .transform((note): NotificationRecord => ({
    title: "Consultation note",
    subtitle:
      [note.staff_info, note.hospital_info?.name, formatWhen(note.created_at)]
        .filter(Boolean)
        .join(" · ") || null,
    status: null,
    sections: rows([
      ["Complaint", note.chief_complaint],
      ["History", note.history_of_complain],
      ["Diagnosis", note.primary_diagnosis],
      ["Other possible diagnoses", note.differential_diagnosis],
      ["Treatment plan", note.treatment_plan],
      ["Care instructions", note.care_instructions],
      ["Advice", note.patient_education],
      ...(note.additional_notes ?? []).map((added): [string, string | null] => [
        `Added ${formatWhen(added.created_at) ?? ""}`.trim(),
        added.note,
      ]),
    ]),
  }));

/** `PatientDischargeFormRead`: only the follow-up, by design (no clinical content). */
const dischargeSummary = z
  .object({
    created_at: optionalText,
    discharged_by_info: person,
    follow_up_clinic: optionalText,
    follow_up_date: optionalText,
    follow_up_time: optionalText,
    follow_up_instructions: optionalText,
  })
  .transform((form): NotificationRecord => ({
    title: "Discharge summary",
    subtitle:
      [form.discharged_by_info, formatWhen(form.created_at)].filter(Boolean).join(" · ") || null,
    status: null,
    sections: rows([
      ["Follow-up clinic", form.follow_up_clinic],
      [
        "Follow-up",
        [form.follow_up_date, form.follow_up_time?.slice(0, 5)].filter(Boolean).join(" at "),
      ],
      ["Instructions", form.follow_up_instructions],
    ]),
  }));

const verificationWords: Record<string, string> = {
  confirmed: "Confirmed",
  refuted: "Ruled out",
  presumed: "Unverified",
  unconfirmed: "Unverified",
};

/** A blood group or genotype recording (`BloodGroup`'s `display`, `Genotype`'s `genotype`). */
const recording = (title: string, field: "display" | "genotype") =>
  z
    .looseObject({
      verification_status: z.string().catch("unconfirmed"),
      report_source: z.string().catch(""),
      facility_info: z.object({ name: z.string() }).nullish().catch(null),
      created_at: z.string(),
    })
    .transform((row): NotificationRecord => ({
      title: `${title}: ${typeof row[field] === "string" ? row[field] : "—"}`,
      subtitle:
        [
          row.report_source === "patient" ? "Added by you" : row.facility_info?.name,
          formatWhen(row.created_at),
        ]
          .filter(Boolean)
          .join(" · ") || null,
      status: verificationWords[row.verification_status] ?? null,
      sections: [],
    }));

const recordReads = {
  lab_result: { url: (id: string) => `/api/lab/test-order-items/mine/${id}`, schema: labResult },
  scan_result: {
    url: (id: string) => `/api/radiology/orders/items/mine/${id}`,
    schema: scanResult,
  },
  soap_note: { url: (id: string) => `/api/records/soap-notes/mine/${id}`, schema: soapNote },
  inpatient_discharge: {
    url: (id: string) => `/api/records/discharge-forms/mine/${id}`,
    schema: dischargeSummary,
  },
  blood_group: {
    url: (id: string) => `/api/patients/blood-groups/mine/${id}`,
    schema: recording("Blood group", "display"),
  },
  genotype: {
    url: (id: string) => `/api/patients/genotypes/mine/${id}`,
    schema: recording("Genotype", "genotype"),
  },
} as const;
export type RecordTarget = keyof typeof recordReads;

export const isRecordTarget = (target: NotificationTarget | null): target is RecordTarget =>
  !!target && target in recordReads;

/**
 * The record a notification opens: the signed-in patient's own, or with `actingFor` (the
 * notification's `patient_hin`) a dependant's or the person they're proxy for, sent as
 * `X-Acting-For`. One they can't open (no link, or a proxy without "view") is a 404 or 403.
 */
export const notificationRecordQuery = (
  target: RecordTarget,
  id: string,
  actingFor: string | null,
) =>
  queryOptions({
    queryKey: notificationKeys.target(target, id, actingFor),
    queryFn: () =>
      request(recordReads[target].schema as z.ZodType<NotificationRecord>, {
        url: recordReads[target].url(encodeURIComponent(id)),
        headers: actingHeaders(actingFor),
      }),
    retry: false,
  });

/**
 * Dev only (`npm run dev` with mocks): make the mock server add a notification, as the backend
 * would, and answer with what its push would carry. The console's `docuhealthPush()` uses it to
 * stand in for Firebase.
 */
export const sendMockPush = (event: string) =>
  request(
    z.object({
      title: z.string(),
      type: z.string(),
      id: z.string(),
      notificationId: z.string(),
    }),
    { method: "POST", url: "/api/__mock__/notifications/push", data: { event } },
  );
