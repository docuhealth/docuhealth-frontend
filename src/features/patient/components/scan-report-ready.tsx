import { PrivateFileList } from "@/components/private-file-list";
import { DetailRows } from "@/features/patient/components/patient-ui";
import { ScanCard } from "@/features/patient/components/scan-card";
import { ScanFullReport } from "@/features/patient/components/scan-full-report";
import { ScanImagesCard } from "@/features/patient/components/scan-images-card";
import { ScanNote } from "@/features/patient/components/scan-note";
import type { ScanView } from "@/features/patient/lib/scans";
import { formatDateCommaTime } from "@/lib/format";

/**
 * A scan whose report is out: its images and files, the impression, the full report
 * and the recommendation, and who did what. Without the report only the order is known.
 */
export function ScanReportReady({ scan, onRetry }: { scan: ScanView; onRetry: () => void }) {
  const report = scan.report;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-4">
        {!report ? (
          <ScanCard title="Report">
            <ScanNote>Images and the report will show here once they’re shared with you.</ScanNote>
          </ScanCard>
        ) : (
          <>
            {scan.images.length > 0 && <ScanImagesCard scanId={scan.id} images={scan.images} />}
            {scan.otherFiles.length > 0 && (
              <ScanCard title="Files">
                <PrivateFileList files={scan.otherFiles} onRetry={onRetry} />
              </ScanCard>
            )}
            {report.impression && (
              <ScanCard title="Impression">
                <p className="type-body-sm-regular">{report.impression}</p>
                <ScanNote>
                  Your doctor will go through this report with you at your next visit.
                </ScanNote>
              </ScanCard>
            )}
            {report.findings && <ScanFullReport findings={report.findings} />}
            {scan.recommendation && (
              <ScanCard title="Recommendation">
                <p className="type-body-sm-regular">{scan.recommendation}</p>
              </ScanCard>
            )}
          </>
        )}
      </div>
      <DetailRows
        rows={[
          ["Body part", report?.bodyPart ?? "—"],
          ["Type", report?.type ?? "—"],
          ["Ordered by", scan.orderedBy ?? "—"],
          ["Reported by", report?.reportedBy ?? "—"],
          ["Reported", report?.reportedAt ? formatDateCommaTime(new Date(report.reportedAt)) : "—"],
        ]}
      />
    </div>
  );
}
