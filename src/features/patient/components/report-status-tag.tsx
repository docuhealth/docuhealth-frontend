import type { SupportReport } from "@/features/patient/api/pending-support";
import { Tag } from "@/features/patient/components/tag";
import { reportStatus } from "@/features/patient/lib/support";

/** "Resolved" in green; else "In review" (amber) for a report, "In progress" for a message. */
export function ReportStatusTag({ report }: { report: SupportReport }) {
  const status = reportStatus(report);
  return <Tag tone={status.tone}>{status.label}</Tag>;
}
