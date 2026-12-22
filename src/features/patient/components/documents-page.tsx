import { useListState } from "@/lib/list-memory";
import { FileTextIcon, MagnifyingGlassIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { SearchField } from "@/components/dashboard/search-field";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import { DocumentFilterChips } from "@/features/patient/components/document-filter-chips";
import { DocumentRow } from "@/features/patient/components/document-row";
import { DocumentUploadDialog } from "@/features/patient/components/document-upload-dialog";
import { DocumentsEmpty } from "@/features/patient/components/documents-empty";
import { PageHeading } from "@/features/patient/components/page-heading";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import {
  type DocumentFilter,
  groupDocuments,
  shownDocuments,
} from "@/features/patient/lib/documents";
import { canManage } from "@/features/patient/lib/profiles";
import { useDocuments } from "@/features/patient/lib/use-documents";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";
import { plural } from "@/lib/format";

/**
 * The patient's documents (results, prescriptions, reports, bills, vaccination records and their
 * own uploads), recent then earlier, by kind and search. `upload` opens the upload dialog.
 */
export function DocumentsPage({ upload = false }: { upload?: boolean }) {
  const { documents, isError } = useDocuments();
  // Uploading needs the "manage" power when acting for someone.
  const manage = canManage(useViewedPerson());
  const [filter, setFilter] = useListState<DocumentFilter>("patient.documents-page.filter", "all");
  const [search, setSearch] = useListState("patient.documents-page.search", "");
  const [uploading, setUploading] = useState(upload && manage);
  const shown = shownDocuments(documents ?? [], filter, search);

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title="Documents"
        subtitle={documents?.length ? plural(documents.length, "file") : null}
        back={{ to: "/patient/health", label: "Back to Health" }}
      />
      {!documents && !isError ? (
        <ListSkeleton />
      ) : !documents?.length ? (
        <DocumentsEmpty
          icon={<FileTextIcon />}
          title="No documents yet"
          description="Results, prescriptions and reports from your facilities will appear here. You can also upload your own."
          action={
            manage && (
              <Button
                className="mt-2 h-11 w-full max-w-xs type-heading-sm"
                onClick={() => setUploading(true)}
              >
                <UploadSimpleIcon data-icon="inline-start" />
                Upload a document
              </Button>
            )
          }
        />
      ) : (
        <>
          <SearchField
            label="Search documents"
            placeholder="Search documents"
            value={search}
            onChange={setSearch}
            size="lg"
            clearable
            className="max-w-md"
          />
          <div className="flex items-start justify-between gap-3">
            <DocumentFilterChips value={filter} onChange={setFilter} />
            {manage && (
              <Button
                variant="outline"
                size="icon-lg"
                aria-label="Upload a document"
                onClick={() => setUploading(true)}
                className="shrink-0 rounded-full bg-card"
              >
                <UploadSimpleIcon className="size-4" />
              </Button>
            )}
          </div>
          {shown.length === 0 ? (
            <DocumentsEmpty
              icon={<MagnifyingGlassIcon />}
              title={search.trim() ? `No results for “${search.trim()}”` : "No documents here"}
              description={
                search.trim()
                  ? "Check the spelling or try another word. We search the name, type and facility of every document."
                  : "None of your documents are of this kind yet."
              }
            />
          ) : (
            groupDocuments(shown).map((group) => (
              <section key={group.label} aria-label={group.label} className="flex flex-col gap-2">
                <SectionLabel>{group.label}</SectionLabel>
                <RecordList label={`${group.label} documents`}>
                  {group.documents.map((document) => (
                    <DocumentRow key={document.id} document={document} />
                  ))}
                </RecordList>
              </section>
            ))
          )}
        </>
      )}
      {manage && <DocumentUploadDialog open={uploading} onOpenChange={setUploading} />}
    </div>
  );
}
