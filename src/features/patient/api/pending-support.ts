import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): messages to support and problems with the app. The API's reports
// (`support-tickets.ts`) don't cover them, and nothing can be added to one once it's sent.
// Attachments can't be uploaded either (only their names are sent here).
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

/** What the patient sent: a message to support, or a problem with the app. */
const reportKinds = ["message", "problem"] as const;
export type ReportKind = (typeof reportKinds)[number];

const reportSchema = z.object({
  id: z.string(),
  /** "SP-10417" for a message to support, "RP-20317" for a problem. */
  reference: z.string(),
  kind: z.enum(reportKinds),
  /** "Problem with Sign in". */
  title: z.string(),
  sentAt: z.string(),
  /** What a message is about, or where the problem happened: "Bills & payments". */
  topic: z.string().nullable(),
  message: z.string(),
  /** File names. */
  attachments: z.array(z.string()),
  /** The app, browser and device an app issue happened on, if the patient included them. */
  device: z.string().nullable(),
  /** What the patient added after sending ("Add more information"). */
  notes: z.array(z.object({ at: z.string(), message: z.string() })),
  /** Support picked it up. */
  forwardedAt: z.string().nullable(),
  /** Support has replied. */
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
  "kind" | "title" | "topic" | "message" | "device" | "attachments"
>;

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
