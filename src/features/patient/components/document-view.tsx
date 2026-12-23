import {
  DownloadSimpleIcon,
  FileTextIcon,
  PrinterIcon,
  ShareNetworkIcon,
} from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { FileUnavailable } from "@/components/file-unavailable";
import { Button } from "@/components/ui/button";
import { BillPdfButton } from "@/features/patient/components/bill-pdf-button";
import { DocumentDeleteButton } from "@/features/patient/components/document-delete-button";
import { DocumentPaper } from "@/features/patient/components/document-paper";
import { DocumentsEmpty } from "@/features/patient/components/documents-empty";
import { PageHeading } from "@/features/patient/components/page-heading";
import { DetailRows, SectionLabel } from "@/features/patient/components/patient-ui";
import { ScanNote } from "@/features/patient/components/scan-note";
import {
  documentAdded,
  documentHeadingLine,
  facilityLabel,
  outsideRange,
  typeLabel,
  uploaderLine,
} from "@/features/patient/lib/documents";
import { canManage } from "@/features/patient/lib/profiles";
import { slug } from "@/features/patient/lib/results";
import { useDocuments } from "@/features/patient/lib/use-documents";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";
import { comingSoon, OTHER_DOWNLOADS, PRINTING } from "@/lib/coming-soon";
import { plural } from "@/lib/format";

/**
 * One document: its page, Download (the file itself for an upload, a PDF of the page otherwise),
 * Share, Print, Delete for an upload, its details and any out-of-range note.
 */
export function DocumentView({ documentId }: { documentId: string }) {
  const { documents, isError, refetch } = useDocuments();
  // Deleting an upload needs the "manage" power when acting for someone.
  const manage = canManage(useViewedPerson());
  const document = documents?.find((candidate) => candidate.id === documentId);
  const outside = document ? outsideRange(document) : 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeading
        title={document?.title ?? "Document"}
        subtitle={document ? documentHeadingLine(document) : null}
        back={{ to: "/patient/health/documents", label: "Back to Documents" }}
      />
      {!documents && !isError ? (
        <ListSkeleton />
      ) : !document ? (
        <DocumentsEmpty
          icon={<FileTextIcon />}
          title="Document not found"
          description="It may have been removed from your record."
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
          <DocumentPaper document={document} onRetry={refetch} />
          <div className="flex flex-col gap-4 print:hidden">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
              {document.url && !OTHER_DOWNLOADS ? (
                <Button className="h-11 type-heading-sm" onClick={comingSoon("Downloading")}>
                  <DownloadSimpleIcon data-icon="inline-start" />
                  Download
                </Button>
              ) : document.url ? (
                // An uploaded file: open (or save) the file itself.
                <Button className="h-11 type-heading-sm" asChild>
                  <a href={document.url} target="_blank" rel="noreferrer" download>
                    <DownloadSimpleIcon data-icon="inline-start" />
                    Download
                  </a>
                </Button>
              ) : document.kind === "upload" ? (
                <FileUnavailable onRetry={refetch} className="h-11 rounded-md border" />
              ) : (
                // TODO(api): no PDF of a facility's document; this one is drawn from the page.
                <BillPdfButton
                  fileName={`${slug(document.title) || "document"}.pdf`}
                  document={<DocumentPaper document={document} />}
                  className="h-11 type-heading-sm"
                >
                  Download PDF
                </BillPdfButton>
              )}
              <Button variant="outline" className="h-11 type-heading-sm" asChild>
                <Link to="/patient/sharing">
                  <ShareNetworkIcon data-icon="inline-start" />
                  Share
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-11 type-heading-sm"
                onClick={PRINTING ? () => window.print() : comingSoon("Printing")}
              >
                <PrinterIcon data-icon="inline-start" />
                Print
              </Button>
              {document.kind === "upload" && manage && (
                <DocumentDeleteButton id={document.id} title={document.title} />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <SectionLabel>Details</SectionLabel>
              <DetailRows
                rows={[
                  ["Type", typeLabel(document)],
                  ["Facility", facilityLabel(document) ?? uploaderLine(document)],
                  ["Ordered by", document.orderedBy ?? "—"],
                  ["Added", documentAdded(document.addedAt)],
                ]}
              />
            </div>
            {outside > 0 && (
              <ScanNote
                tone="warning"
                title={`${plural(outside, "result")} ${outside === 1 ? "is" : "are"} outside the normal range`}
              >
                Your doctor will go through it with you. “Low” or “High” isn’t a diagnosis.
              </ScanNote>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
