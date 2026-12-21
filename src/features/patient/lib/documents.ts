import type { DocumentKind, PatientDocument } from "@/features/patient/api/pending-documents";
import { type ResultValue, slug } from "@/features/patient/lib/results";
import {
  formatDateCommaTime,
  formatDay,
  formatDayMonth,
  formatFileSize,
  formatTime,
} from "@/lib/format";

// Working out the Documents pages from the patient's documents: their uploads (the API) and the
// facilities' documents (TODO(api): pending records, api/pending-documents.ts).

/** The chips over the list: all documents, or one kind of them. */
export const documentFilters = [
  { value: "all", label: "All" },
  { value: "results", label: "Results" },
  { value: "prescriptions", label: "Prescriptions" },
  { value: "vaccines", label: "Vaccines" },
  { value: "uploaded", label: "Uploaded" },
  { value: "reports", label: "Reports" },
  { value: "bills", label: "Bills" },
] as const;
export type DocumentFilter = (typeof documentFilters)[number]["value"];

const filterOf: Record<DocumentKind, DocumentFilter> = {
  result: "results",
  prescription: "prescriptions",
  immunisation: "vaccines",
  upload: "uploaded",
  report: "reports",
  imaging: "reports",
  bill: "bills",
};

const kindLabels: Record<DocumentKind, string> = {
  result: "Lab result",
  prescription: "Prescription",
  immunisation: "Immunisation",
  report: "Report",
  imaging: "Imaging",
  bill: "Bill",
  upload: "Uploaded",
};

/** "Lab result", "Prescription", "Uploaded". */
const kindLabel = (kind: DocumentKind) => kindLabels[kind];

/** The document's type in full: "Lab result · Haematology". */
export const typeLabel = (document: PatientDocument) =>
  [kindLabel(document.kind), document.subtype].filter(Boolean).join(" · ");

/** Where it came from: "ABC Hospital, Ikeja", or null for the patient's own upload. */
export const facilityLabel = (document: PatientDocument) =>
  document.facility ? [document.facility, document.facilityArea].filter(Boolean).join(", ") : null;

/** Documents of the chosen kind whose name, type or facility has `search` in it, in order. */
export function shownDocuments(
  documents: PatientDocument[],
  filter: DocumentFilter,
  search: string,
) {
  const term = search.trim().toLowerCase();
  return documents.filter(
    (document) =>
      (filter === "all" || filterOf[document.kind] === filter) &&
      (!term ||
        [document.title, typeLabel(document), document.facility]
          .filter(Boolean)
          .some((text) => text!.toLowerCase().includes(term))),
  );
}

const DAY = 24 * 60 * 60_000;
const RECENT_FOR_DAYS = 21;
const NEW_FOR_DAYS = 3;

/** "Recent" (the last three weeks) and "Earlier", each only when it has documents. */
export function groupDocuments(documents: PatientDocument[], now = new Date()) {
  const recent = (document: PatientDocument) =>
    now.getTime() - new Date(document.addedAt).getTime() < RECENT_FOR_DAYS * DAY;
  return [
    { label: "Recent", documents: documents.filter(recent) },
    { label: "Earlier", documents: documents.filter((document) => !recent(document)) },
  ].filter((group) => group.documents.length > 0);
}

/** A facility's document added in the last few days (not one the patient uploaded). */
export function isNewDocument(document: PatientDocument, now = new Date()) {
  const age = now.getTime() - new Date(document.addedAt).getTime();
  return document.kind !== "upload" && age >= 0 && age < NEW_FOR_DAYS * DAY;
}

/** A row's line: "Lab result · ABC Hospital", "Prescription · Dr. Adaeze Okafor". */
export function documentCaption(document: PatientDocument) {
  const parts =
    document.kind === "upload"
      ? [
          uploaderLine(document),
          document.sizeBytes == null ? null : formatFileSize(document.sizeBytes),
        ]
      : [
          kindLabel(document.kind),
          document.kind === "prescription"
            ? (document.orderedBy ?? document.facility)
            : document.facility,
        ];
  return parts.filter(Boolean).join(" · ");
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** A row's date: "Today", "28 Oct", or "28 Oct 2025" from another year. */
export function documentDate(at: string, now = new Date()) {
  const date = new Date(at);
  if (sameDay(date, now)) return "Today";
  return date.getFullYear() === now.getFullYear() ? formatDayMonth(date) : formatDay(date);
}

/** When it was added, in full: "Today, 9:12 AM" or "25 Sep 2026, 9:12 AM". */
export function documentAdded(at: string, now = new Date()) {
  const date = new Date(at);
  return sameDay(date, now) ? `Today, ${formatTime(date)}` : formatDateCommaTime(date);
}

/** Who uploaded a file: "Uploaded by you", or by the guardian or proxy who did. */
export const uploaderLine = (document: PatientDocument) =>
  document.uploadedBy && document.uploadedBy !== "you"
    ? `Uploaded by ${document.uploadedBy}`
    : "Uploaded by you";

/** The line under the page title: "ABC Hospital · Today, 9:12 AM". */
export const documentHeadingLine = (document: PatientDocument, now = new Date()) =>
  [document.facility ?? uploaderLine(document), documentAdded(document.addedAt, now)].join(" · ");

/** The line under the title on the paper: when it was collected and who asked for it. */
export function paperLine(document: PatientDocument) {
  const by = document.kind === "prescription" ? "Prescribed by" : "Ordered by";
  return (
    [
      document.collectedAt && `Collected ${formatDateCommaTime(new Date(document.collectedAt))}`,
      document.orderedBy && `${by} ${document.orderedBy}`,
    ]
      .filter(Boolean)
      .join(" · ") || null
  );
}

/** A lab document's values in the shape the Test results pieces take. */
export const resultValues = (document: PatientDocument): ResultValue[] =>
  document.values.map((value) => ({
    ...value,
    id: slug(value.name),
    about: null,
    history: [],
  }));

/** How many of a lab document's values are outside their normal range. */
export const outsideRange = (document: PatientDocument) =>
  document.values.filter((value) => value.flag !== "normal").length;

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const uploadTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
]);

/** Why a file can't be uploaded (not a PDF or a photo the API takes, or over 10 MB), or null. */
export function uploadProblem(file: File) {
  if (!uploadTypes.has(file.type)) return "Choose a PDF, JPG, PNG, WebP or HEIC file.";
  if (file.size > MAX_UPLOAD_BYTES) return "That file is over 10 MB. Choose a smaller one.";
  if (file.size === 0) return "That file is empty. Choose another one.";
  return null;
}
