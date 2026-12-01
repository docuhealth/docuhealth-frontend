import { FileTextIcon, PrinterIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { BillPdfButton } from "@/features/patient/components/bill-pdf-button";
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
} from "@/features/patient/lib/documents";
import { slug } from "@/features/patient/lib/results";
import { useDocuments } from "@/features/patient/lib/use-documents";
import { plural } from "@/lib/format";

/** One document: its page, Download PDF / Share / Print, its details and any out-of-range note. */
export function DocumentView({ documentId }: { documentId: string }) {
  const { documents, isError } = useDocuments();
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
          <DocumentPaper document={document} />
          <div className="flex flex-col gap-4 print:hidden">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {/* TODO(api): no PDF of a patient's document; this one is drawn from the page. */}
              <BillPdfButton
                fileName={`${slug(document.title) || "document"}.pdf`}
                document={<DocumentPaper document={document} />}
                className="h-11 type-heading-sm"
              >
                Download PDF
              </BillPdfButton>
              <Button variant="outline" className="h-11 type-heading-sm" asChild>
                <Link to="/patient/sharing">
                  <ShareNetworkIcon data-icon="inline-start" />
                  Share
                </Link>
              </Button>
              <Button
                variant="outline"
                className="h-11 type-heading-sm"
                onClick={() => window.print()}
              >
                <PrinterIcon data-icon="inline-start" />
                Print
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              <SectionLabel>Details</SectionLabel>
              <DetailRows
                rows={[
                  ["Type", typeLabel(document)],
                  ["Facility", facilityLabel(document) ?? "Uploaded by you"],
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
