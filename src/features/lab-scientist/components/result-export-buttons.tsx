import { useQuery } from "@tanstack/react-query";
import { ReportExportButtons } from "@/components/report-export-buttons";
import { useLogResultDownload } from "@/features/lab-scientist/api/mutations";
import { labProfileQuery } from "@/features/lab-scientist/api/queries";
import type { TestOrder } from "@/features/lab-scientist/api/schemas";
import { LabOfficialReport } from "@/features/lab-scientist/components/lab-official-report";
import { resultExportBlocker, resultFileName } from "@/features/lab-scientist/lib/stage";
import { reportLogoUrl } from "@/lib/report-logo";

/**
 * Preview, print and download a completed order's results, as the official lab report. Only
 * results that are in can leave (`resultExportBlocker`); each download is logged in the lab's
 * audit trail, without waiting for it.
 */
export function ResultExportButtons({
  order,
  outlineClassName,
  primaryClassName,
}: {
  order: TestOrder;
  outlineClassName?: string;
  primaryClassName?: string;
}) {
  const { data: profile } = useQuery(labProfileQuery());
  const logDownload = useLogResultDownload();
  const { result } = order;
  return (
    <ReportExportButtons
      blocker={resultExportBlocker(order)}
      logoUrl={reportLogoUrl(order.provider, profile?.hospital)}
      report={({ at, logo }) =>
        result && <LabOfficialReport order={order} result={result} issuedAt={at} logo={logo} />
      }
      title={`Lab report · ${order.patient.name}`}
      fileName={resultFileName(order)}
      onExport={() => {
        if (result && result.ids.length > 0) logDownload.mutate(result.ids);
      }}
      outlineClassName={outlineClassName}
      primaryClassName={primaryClassName}
    />
  );
}
