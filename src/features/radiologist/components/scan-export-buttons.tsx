import { useQuery } from "@tanstack/react-query";
import { ReportExportButtons } from "@/components/report-export-buttons";
import { useLogReportDownload } from "@/features/radiologist/api/mutations";
import { radiologistProfileQuery } from "@/features/radiologist/api/queries";
import type { ScanOrder } from "@/features/radiologist/api/schemas";
import { RadiologyOfficialReport } from "@/features/radiologist/components/radiology-official-report";
import { reportExportBlocker, reportFileName } from "@/features/radiologist/lib/stage";
import { reportLogoUrl } from "@/lib/report-logo";

/**
 * Preview, print and download a completed scan's report, as the official radiology report. Only
 * a finished report can leave (`reportExportBlocker`); each download is logged in the audit
 * trail, without waiting for it.
 */
export function ScanExportButtons({
  order,
  outlineClassName,
  primaryClassName,
}: {
  order: ScanOrder;
  outlineClassName?: string;
  primaryClassName?: string;
}) {
  const { data: profile } = useQuery(radiologistProfileQuery());
  const logDownload = useLogReportDownload();
  const { result } = order;
  return (
    <ReportExportButtons
      blocker={reportExportBlocker(order)}
      logoUrl={reportLogoUrl(order.provider, profile?.hospital)}
      report={({ at, logo }) =>
        result && (
          <RadiologyOfficialReport order={order} result={result} issuedAt={at} logo={logo} />
        )
      }
      title={`Radiology report · ${order.patient.name}`}
      fileName={reportFileName(order)}
      onExport={() => {
        if (result) logDownload.mutate(result.id);
      }}
      outlineClassName={outlineClassName}
      primaryClassName={primaryClassName}
    />
  );
}
