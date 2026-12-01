import type { PatientDocument } from "@/features/patient/api/pending-documents";
import { DocumentKindIcon } from "@/features/patient/components/document-kind-icon";
import { RelatedRow } from "@/features/patient/components/related-row";
import { Tag } from "@/features/patient/components/tag";
import { documentCaption, documentDate, isNewDocument } from "@/features/patient/lib/documents";

/** A document in the list: its kind's icon, title, type and source, and the date (and New). */
export function DocumentRow({ document }: { document: PatientDocument }) {
  return (
    <RelatedRow
      icon={<DocumentKindIcon kind={document.kind} />}
      title={document.title}
      detail={documentCaption(document)}
      status={
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="type-caption text-fg-caption">{documentDate(document.addedAt)}</span>
          {isNewDocument(document) && <Tag tone="success">New</Tag>}
        </span>
      }
      to="/patient/health/documents/$documentId"
      params={{ documentId: document.id }}
    />
  );
}
