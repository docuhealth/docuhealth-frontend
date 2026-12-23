import { Tag } from "@/features/patient/components/tag";
import type { ReportSummary } from "@/features/patient/lib/support";

/** Where a report stands: "Resolved" in green, "In review" in amber, "Withdrawn" in grey. */
export function ReportStatusTag({ status }: { status: ReportSummary["status"] }) {
  return <Tag tone={status.tone}>{status.label}</Tag>;
}
