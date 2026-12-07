import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { request } from "@/lib/api";
import {
  type AuditLogList,
  auditLogPageSchema,
  type AuditType,
} from "@/features/audit-logs/api/schemas";

/** Narrowing a log: a staff or patient name or HIN, a staff sqid and Lagos days (YYYY-MM-DD). */
type AuditLogFilters = { search?: string; staff?: string; startDate?: string; endDate?: string };

const auditLogKeys = {
  all: ["audit-logs"] as const,
  list: (type: AuditType, page: number, filters: AuditLogFilters) =>
    [...auditLogKeys.all, type, page, filters] as const,
};

export const AUDIT_LOGS_PAGE_SIZE = 10;

/**
 * A page of one kind of download log, newest first, narrowed by `filters` (both days included).
 * The page has no controls for them yet.
 */
export const auditLogListQuery = (type: AuditType, page: number, filters: AuditLogFilters = {}) =>
  queryOptions({
    queryKey: auditLogKeys.list(type, page, filters),
    queryFn: async (): Promise<AuditLogList> => {
      const { count, results } = await request(auditLogPageSchema, {
        url: "/api/audits/audit-logs",
        params: {
          type,
          search: filters.search || undefined,
          staff: filters.staff || undefined,
          start_date: filters.startDate || undefined,
          end_date: filters.endDate || undefined,
          page,
          size: AUDIT_LOGS_PAGE_SIZE,
        },
      });
      return { total: count, items: results };
    },
    placeholderData: keepPreviousData,
    // A refusal (403) won't change by asking again.
    retry: false,
  });
