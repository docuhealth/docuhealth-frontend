import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { paginated, request } from "@/lib/api";
import { FRESH_LINKS } from "@/lib/private-files";
import { fullName, optionalText, text } from "@/lib/staff-profile";
import {
  ticketDetail,
  ticketDetailFields,
  ticketFields,
  ticketRow,
  type TicketStatus,
} from "@/lib/support-tickets";

// Patients' reports for whoever answers them (`/api/support/tickets`, PR 299): a facility's admin
// gets those about records it holds (a hospital's also its lab's, pharmacy's and radiology's), a
// DocuHealth admin the rest. The API decides from who's asking.

const TICKETS = "/api/support/tickets";
export const REPORTS_PAGE_SIZE = 10;

const reportKeys = {
  all: ["support-reports"] as const,
  list: (status: TicketStatus, page: number) => [...reportKeys.all, "list", status, page] as const,
  count: (status: TicketStatus) => [...reportKeys.all, "count", status] as const,
  detail: (id: string) => [...reportKeys.all, "detail", id] as const,
};

const patientInfo = z
  .object({ hin: z.string(), firstname: text, lastname: text })
  .transform((patient) => ({
    hin: patient.hin,
    name: fullName(patient.firstname, patient.lastname) || patient.hin,
  }));

const reportRowSchema = z
  .object({ ...ticketFields, patient_info: patientInfo })
  .transform((row) => ({ ...ticketRow(row), patient: row.patient_info }));
export type PatientReport = z.output<typeof reportRowSchema>;

const filedByLabels: Record<string, string> = {
  patient: "The patient",
  guardian: "Their guardian",
  proxy: "Their proxy",
};

const reportDetailSchema = z
  .object({
    ...ticketDetailFields,
    patient_info: patientInfo,
    filed_by_info: z.object({ role: optionalText, firstname: text, lastname: text }).nullish(),
  })
  .transform((ticket) => ({
    ...ticketDetail(ticket),
    patient: ticket.patient_info,
    /** "Their guardian, Ada Obi"; null when the API doesn't say. */
    filedBy: ticket.filed_by_info
      ? [
          filedByLabels[ticket.filed_by_info.role ?? ""] ?? null,
          fullName(ticket.filed_by_info.firstname, ticket.filed_by_info.lastname),
        ]
          .filter(Boolean)
          .join(", ") || null
      : null,
  }));
export type PatientReportDetail = z.output<typeof reportDetailSchema>;

/** A page of the reports in one status, oldest first (the API's order). */
export const patientReportsQuery = (status: TicketStatus, page: number) =>
  queryOptions({
    queryKey: reportKeys.list(status, page),
    queryFn: () =>
      request(paginated(reportRowSchema), {
        url: TICKETS,
        params: { status, page, size: REPORTS_PAGE_SIZE },
      }),
    placeholderData: keepPreviousData,
  });

/** How many reports are in a status, for its tab. TODO(api): no counts in one call. */
export const patientReportCountQuery = (status: TicketStatus) =>
  queryOptions({
    queryKey: reportKeys.count(status),
    queryFn: () =>
      request(paginated(z.unknown()), { url: TICKETS, params: { status, page: 1, size: 1 } }),
    select: (page) => page.total,
  });

export const patientReportQuery = (id: string) =>
  queryOptions({
    queryKey: reportKeys.detail(id),
    queryFn: () => request(reportDetailSchema, { url: `${TICKETS}/${encodeURIComponent(id)}` }),
    ...FRESH_LINKS,
  });

/** Starts reviewing a report, or resolves one with a note the patient reads. */
export function useAnswerReport(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answer: { step: "start-review" } | { step: "resolve"; note: string }) =>
      request(z.unknown(), {
        method: "POST",
        url: `${TICKETS}/${encodeURIComponent(id)}/${answer.step}`,
        data: answer.step === "resolve" ? { resolution_note: answer.note } : {},
      }),
    // After a refusal too: the patient may have withdrawn it, or a colleague answered.
    onSettled: () => queryClient.invalidateQueries({ queryKey: reportKeys.all }),
  });
}
