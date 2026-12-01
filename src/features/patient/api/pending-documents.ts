import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";
import { NotAvailableYetError } from "@/lib/not-available";

// TODO(api): the patient's documents (Health → Documents). The API has no list of a patient's
// files: no results, prescriptions, reports, bills or vaccination records as documents, no PDF of
// any of them, and no way for a patient to upload their own (e.g. an insurance card). Like
// api/pending.ts: demo data from src/mocks/patient-documents.ts on the mock dev server, empty
// everywhere else, and uploading fails there with "… isn't available yet". When the endpoints
// land, point these at them.

const PENDING = "/api/pending/patient/documents";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
}

/**
 * A multipart POST to the mock server in dev; everywhere else it fails, saying `what` isn't
 * available.
 */
function pendingAction<T extends z.ZodType>(schema: T, what: string, path: string, data: FormData) {
  if (!mocked()) return Promise.reject(new NotAvailableYetError(what));
  return request(schema, {
    method: "POST",
    url: `${PENDING}${path}`,
    data,
    // The client defaults to JSON; let the browser set the multipart boundary.
    headers: { "Content-Type": "multipart/form-data" },
  });
}

const documentKeys = { all: ["patient", "pending", "documents"] as const };

export const documentKinds = [
  "result",
  "prescription",
  "immunisation",
  "report",
  "imaging",
  "bill",
  "upload",
] as const;
export type DocumentKind = (typeof documentKinds)[number];

/** One lab value printed on a result, against its normal range. */
const documentValueSchema = z.object({
  name: z.string(),
  value: z.string(),
  unit: z.string(),
  flag: z.enum(["normal", "low", "high"]),
  low: z.string().nullable(),
  high: z.string().nullable(),
});

export const patientDocumentSchema = z.object({
  id: z.string(),
  /** "Full Blood Count", "Insurance card.pdf". */
  title: z.string(),
  kind: z.enum(documentKinds),
  /** What kind of result or report, e.g. "Haematology". */
  subtype: z.string().nullable(),
  facility: z.string().nullable(),
  /** The town, e.g. "Ikeja": "ABC Hospital, Ikeja". */
  facilityArea: z.string().nullable(),
  /** The part of the facility it came from, e.g. "Laboratory". */
  department: z.string().nullable(),
  /** Who ordered or prescribed it: "Dr. Adaeze Okafor". */
  orderedBy: z.string().nullable(),
  /** When it was added to the patient's record. */
  addedAt: z.string(),
  /** When the sample was taken, for a lab result. */
  collectedAt: z.string().nullable(),
  /** "Lab Scientist B. Adeyemi", once checked. */
  verifiedBy: z.string().nullable(),
  verifiedAt: z.string().nullable(),
  /** The file's size, for one the patient uploaded. */
  sizeBytes: z.number().nullable(),
  /** The values of a lab result; empty for anything else. */
  values: z.array(documentValueSchema),
  /** What a document that isn't a lab result says, in short. */
  summary: z.string().nullable(),
});
export type PatientDocument = z.output<typeof patientDocumentSchema>;

/** Every document in the patient's record, newest first. */
export const documentsQuery = () =>
  queryOptions({
    queryKey: documentKeys.all,
    queryFn: () => pendingRequest(z.array(patientDocumentSchema), "", []),
  });

/** Add a file (a photo or a PDF) to the patient's documents. TODO(api): no upload endpoint. */
export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const data = new FormData();
      data.append("file", file);
      return pendingAction(patientDocumentSchema, "Uploading documents", "", data);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: documentKeys.all }),
  });
}
