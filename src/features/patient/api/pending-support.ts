import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): help & support. The API has nothing for it: no support messages or tickets, no way
// for a patient to report wrong information in their record or access they don't recognise, and
// no list of what they've reported or how far it's got. Attachments can't be uploaded either
// (only their names are sent here).
// On the mock dev server (`npm run dev`) all of this comes from src/mocks/patient-support.ts and
// sending works there; on staging and live the list is empty and sending fails with "… isn't
// available yet". When the endpoints land, point these at the real paths.

const PENDING = "/api/pending/patient/support";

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

const supportKeys = {
  all: ["patient", "pending", "support"] as const,
};

/**
 * What the patient sent: a message to support, a problem with the app, wrong information in
 * their record, or access to it they don't recognise.
 */
export const reportKinds = ["message", "problem", "incorrect", "access"] as const;
export type ReportKind = (typeof reportKinds)[number];

const reportSchema = z.object({
  id: z.string(),
  /** "SP-10417" for a message to support, "RP-20481" for a report. */
  reference: z.string(),
  kind: z.enum(reportKinds),
  /** "Wrong date on Lipid profile". */
  title: z.string(),
  sentAt: z.string(),
  /** What a message is about: "Bills & payments". */
  topic: z.string().nullable(),
  /** The record that's wrong: "Lipid profile · 12 Oct". */
  record: z.string().nullable(),
  facility: z.string().nullable(),
  /** What's wrong with the record: "Wrong date". */
  problem: z.string().nullable(),
  /** Who saw the record without permission. */
  who: z.string().nullable(),
  /** When they saw it. */
  when: z.string().nullable(),
  /** What the patient wrote; may be empty where it's optional. */
  message: z.string(),
  /** File names. */
  attachments: z.array(z.string()),
  /** The app, browser and device an app issue happened on, if the patient included them. */
  device: z.string().nullable(),
  /** What the patient added after sending ("Add more information"). */
  notes: z.array(z.object({ at: z.string(), message: z.string() })),
  /** Passed to whoever handles it: the facility, the Privacy team, or support picking it up. */
  forwardedAt: z.string().nullable(),
  /** The facility or Privacy team has checked it, or support has replied. */
  reviewedAt: z.string().nullable(),
  resolvedAt: z.string().nullable(),
});
export type SupportReport = z.output<typeof reportSchema>;

const reportsSchema = z.object({ reports: z.array(reportSchema) });

/** Everything the patient has reported or asked support, newest first. */
export const supportReportsQuery = () =>
  queryOptions({
    queryKey: supportKeys.all,
    queryFn: () => pendingRequest(reportsSchema, "/reports", { reports: [] }),
  });

/** A new message or report, as the patient filled it in. */
export type NewReport = Pick<
  SupportReport,
  | "kind"
  | "title"
  | "topic"
  | "record"
  | "facility"
  | "problem"
  | "who"
  | "when"
  | "message"
  | "device"
> & {
  attachments: string[];
  /** The access-history entry reported, for unexpected access. */ accessId: string | null;
};

/** Sends a message or report; resolves to it, with its reference. */
export function useSendReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (report: NewReport) =>
      pendingAction(
        reportSchema,
        report.kind === "message" ? "Messaging support" : "Sending a report",
        "/reports",
        report,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: supportKeys.all }),
  });
}

/** "Add more information" to a report that's still open; resolves to the updated report. */
export function useAddReportInfo(reportId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: string) =>
      pendingAction(
        reportSchema,
        "Adding to a report",
        `/reports/${encodeURIComponent(reportId)}/notes`,
        { message },
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: supportKeys.all }),
  });
}
