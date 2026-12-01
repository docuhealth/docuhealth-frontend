import { documentsQuery, type PatientDocument } from "@/features/patient/api/pending-documents";
import { useOwnQuery } from "@/features/patient/lib/use-own-query";

const none: PatientDocument[] = [];

/**
 * The signed-in patient's documents, newest first (`undefined` while loading). TODO(api): a
 * pending record, empty outside the mock dev server, and nobody else's while viewing them.
 */
export function useDocuments() {
  const { data, isError } = useOwnQuery(documentsQuery(), none);
  return { documents: data, isError };
}
