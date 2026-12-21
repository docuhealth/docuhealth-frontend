import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { env } from "@/env";
import { request } from "@/lib/api";

// TODO(api): the facilities' documents (Health → Documents). The API serves the files a patient
// uploaded (api/health-records.ts) but not results, prescriptions, reports, bills or vaccination
// records as documents, nor a PDF of any of them. Like api/pending.ts: demo data from
// src/mocks/patient-documents.ts on the mock dev server, empty everywhere else.

const PENDING = "/api/pending/patient/documents";

const mocked = () => import.meta.env.DEV && env.VITE_ENABLE_MOCKS;

/** The mock server's demo data in dev; `empty` everywhere else. */
function pendingRequest<T extends z.ZodType>(schema: T, path: string, empty: z.output<T>) {
  if (!mocked()) return Promise.resolve(empty);
  return request(schema, { url: `${PENDING}${path}` });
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
  /** An uploaded file's address, to open or download it. */
  url: z.string().nullable().default(null),
  /** An uploaded file's type, e.g. "application/pdf". */
  contentType: z.string().nullable().default(null),
  /** Who uploaded it: "you", or their name (a guardian or proxy). */
  uploadedBy: z.string().nullable().default(null),
});
export type PatientDocument = z.output<typeof patientDocumentSchema>;

/** The facilities' documents in the patient's record (no uploads), newest first. */
export const documentsQuery = () =>
  queryOptions({
    queryKey: documentKeys.all,
    queryFn: () => pendingRequest(z.array(patientDocumentSchema), "", []),
  });
