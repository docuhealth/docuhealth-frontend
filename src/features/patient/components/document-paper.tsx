import { FileUnavailable } from "@/components/file-unavailable";
import { PrivateImage } from "@/components/private-image";
import type { PatientDocument } from "@/features/patient/api/pending-documents";
import { DocumentKindIcon } from "@/features/patient/components/document-kind-icon";
import { DocumentResultsTable } from "@/features/patient/components/document-results-table";
import { Tag } from "@/features/patient/components/tag";
import {
  documentCaption,
  paperLine,
  resultValues,
  typeLabel,
} from "@/features/patient/lib/documents";
import { formatDay } from "@/lib/format";

/** A photo the browser can show (HEIC only shows in Safari, so it's listed by name instead). */
const isImage = (document: PatientDocument) =>
  !!document.contentType?.startsWith("image/") && document.contentType !== "image/heic";

/**
 * A document drawn as its page: who issued it, its title and dates, then its results table (a
 * lab result) or what it says, and who verified it. Also what "Download PDF" saves.
 */
export function DocumentPaper({
  document,
  onRetry,
}: {
  document: PatientDocument;
  /** Read the documents again, for a new link to the file. */
  onRetry?: () => void;
}) {
  const issuer = [document.facility, document.department].filter(Boolean).join(" · ");
  const line = paperLine(document);
  return (
    <article
      aria-label={document.title}
      className="flex flex-col gap-5 rounded-xl border bg-card p-6 shadow-sm sm:p-8"
    >
      <div className="flex items-center justify-between gap-3 border-b pb-3">
        <p className="type-label text-fg-caption">{issuer || typeLabel(document)}</p>
        {document.verifiedBy && <Tag tone="success">Verified</Tag>}
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="type-h4 text-fg-heading">{document.title}</h2>
        {line && <p className="type-body-sm-regular text-fg-body">{line}</p>}
      </div>
      {document.values.length > 0 ? (
        <DocumentResultsTable values={resultValues(document)} />
      ) : document.summary ? (
        <p className="type-body-sm-regular whitespace-pre-line text-fg-body">{document.summary}</p>
      ) : (
        // An uploaded file: a photo shows here; anything else (a PDF) by its name and size.
        <>
          {isImage(document) && (
            <PrivateImage
              key={document.id}
              src={document.url}
              alt={document.title}
              className="max-h-[28rem] w-full rounded-lg border object-contain"
              fallback={<FileUnavailable onRetry={onRetry} className="rounded-lg border p-6" />}
            />
          )}
          <div className="flex items-center gap-3 rounded-lg border border-dashed p-4">
            <span className="grid size-10 shrink-0 place-content-center rounded-md bg-surface text-fg-body [&_svg]:size-5">
              <DocumentKindIcon kind={document.kind} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate type-body-sm-medium text-fg-heading">{document.title}</span>
              <span className="truncate type-caption text-fg-caption">
                {documentCaption(document)}
              </span>
            </span>
          </div>
        </>
      )}
      <div className="flex flex-col gap-4">
        {document.verifiedBy && (
          <p className="type-caption text-fg-caption">
            {[
              `Verified by ${document.verifiedBy}`,
              document.verifiedAt && formatDay(new Date(document.verifiedAt)),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <p className="text-center type-caption text-fg-caption">Page 1 of 1</p>
      </div>
    </article>
  );
}
