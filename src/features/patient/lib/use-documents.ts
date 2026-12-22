import { useQuery } from "@tanstack/react-query";
import {
  type UploadedDocument,
  uploadedDocumentsQuery,
} from "@/features/patient/api/health-records";
import { documentsQuery, type PatientDocument } from "@/features/patient/api/pending-documents";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";
import { compareTimes } from "@/lib/compare-times";

const none: PatientDocument[] = [];

/** An uploaded file in the shape the Documents pages show. */
const asDocument = (upload: UploadedDocument): PatientDocument => ({
  id: upload.id,
  title: upload.title,
  kind: "upload",
  subtype: null,
  facility: null,
  facilityArea: null,
  department: null,
  orderedBy: null,
  addedAt: upload.addedAt,
  collectedAt: null,
  verifiedBy: null,
  verifiedAt: null,
  sizeBytes: upload.sizeBytes,
  values: [],
  summary: null,
  url: upload.url,
  contentType: upload.contentType,
  uploadedBy: upload.uploadedBy,
});

/**
 * The patient's documents, newest first (`undefined` while loading): the files uploaded to their
 * record (the API, for whoever's record is showing) and the facilities' documents. TODO(api): the
 * facilities' documents are pending demo data, the signed-in patient's own only.
 */
export function useDocuments() {
  const uploads = useQuery(uploadedDocumentsQuery());
  const facility = useOwnQuery(documentsQuery(), none);
  const documents =
    uploads.data && facility.data
      ? [...uploads.data.items.map(asDocument), ...facility.data].toSorted((a, b) =>
          compareTimes(b.addedAt, a.addedAt),
        )
      : // Facility documents failing shouldn't hide the uploads, nor the other way round.
        uploads.isError && facility.data
        ? facility.data
        : facility.isError && uploads.data
          ? uploads.data.items.map(asDocument)
          : undefined;
  return {
    documents,
    isError: uploads.isError && facility.isError,
    /** Read the uploads again, for new file links. */
    refetch: () => void uploads.refetch(),
    /** How many files were uploaded: the Health page's Documents count. */
    uploadCount: uploads.data?.total,
  };
}
