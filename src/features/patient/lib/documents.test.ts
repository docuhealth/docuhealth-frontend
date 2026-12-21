import { describe, expect, it } from "vitest";
import type { PatientDocument } from "@/features/patient/api/pending-documents";
import {
  documentCaption,
  documentDate,
  documentHeadingLine,
  groupDocuments,
  isNewDocument,
  outsideRange,
  paperLine,
  shownDocuments,
  typeLabel,
  uploadProblem,
} from "@/features/patient/lib/documents";

const now = new Date(2026, 10, 2, 12, 0);
const daysAgo = (days: number, hour = 9, minute = 12) =>
  new Date(2026, 10, 2 - days, hour, minute).toISOString();

const fbc: PatientDocument = {
  id: "fbc",
  title: "Full Blood Count",
  kind: "result",
  subtype: "Haematology",
  facility: "ABC Hospital",
  facilityArea: "Ikeja",
  department: "Laboratory",
  orderedBy: "Dr. Adaeze Okafor",
  addedAt: daysAgo(0),
  collectedAt: new Date(2026, 8, 25, 8, 12).toISOString(),
  verifiedBy: "Lab Scientist B. Adeyemi",
  verifiedAt: daysAgo(0),
  sizeBytes: null,
  values: [
    { name: "Haemoglobin", value: "12.8", unit: "g/dL", flag: "low", low: "13.0", high: "17.0" },
    { name: "MCV", value: "88", unit: "fL", flag: "normal", low: "80", high: "100" },
  ],
  summary: null,
  url: null,
  contentType: null,
  uploadedBy: null,
};
const amlodipine: PatientDocument = {
  ...fbc,
  id: "amlodipine",
  title: "Amlodipine 10 mg",
  kind: "prescription",
  subtype: null,
  addedAt: daysAgo(5),
  collectedAt: null,
  values: [],
};
const xray: PatientDocument = {
  ...fbc,
  id: "xray",
  title: "Chest X-ray report",
  kind: "imaging",
  subtype: null,
  facility: "LUTH",
  addedAt: daysAgo(40),
  values: [],
};
const card: PatientDocument = {
  ...fbc,
  id: "card",
  title: "Insurance card.pdf",
  kind: "upload",
  subtype: null,
  facility: null,
  facilityArea: null,
  orderedBy: null,
  addedAt: daysAgo(1),
  sizeBytes: 1_200_000,
  values: [],
};
const all = [fbc, card, amlodipine, xray];

describe("shownDocuments", () => {
  it("keeps one kind, counting imaging as a report", () => {
    expect(shownDocuments(all, "reports", "").map((document) => document.id)).toEqual(["xray"]);
    expect(shownDocuments(all, "uploaded", "").map((document) => document.id)).toEqual(["card"]);
    expect(shownDocuments(all, "all", "")).toHaveLength(4);
  });

  it("searches the name, type and facility", () => {
    expect(shownDocuments(all, "all", "blood").map((document) => document.id)).toEqual(["fbc"]);
    expect(shownDocuments(all, "all", "prescription").map((document) => document.id)).toEqual([
      "amlodipine",
    ]);
    expect(shownDocuments(all, "all", " luth ").map((document) => document.id)).toEqual(["xray"]);
    expect(shownDocuments(all, "all", "MRI")).toEqual([]);
  });
});

describe("groupDocuments", () => {
  it("splits the last three weeks from earlier ones and drops an empty group", () => {
    expect(groupDocuments(all, now).map((group) => [group.label, group.documents.length])).toEqual([
      ["Recent", 3],
      ["Earlier", 1],
    ]);
    expect(groupDocuments([xray], now).map((group) => group.label)).toEqual(["Earlier"]);
  });
});

describe("rows", () => {
  it("say what each document is and where it's from", () => {
    expect(documentCaption(fbc)).toBe("Lab result · ABC Hospital");
    expect(documentCaption(amlodipine)).toBe("Prescription · Dr. Adaeze Okafor");
    expect(documentCaption(card)).toBe("Uploaded by you · 1.2 MB");
    expect(typeLabel(fbc)).toBe("Lab result · Haematology");
  });

  it("date them, and mark a facility's new ones", () => {
    expect(documentDate(fbc.addedAt, now)).toBe("Today");
    expect(documentDate(amlodipine.addedAt, now)).toBe("28 Oct");
    expect(documentDate(new Date(2025, 9, 28).toISOString(), now)).toBe("28 Oct 2025");
    expect(isNewDocument(fbc, now)).toBe(true);
    expect(isNewDocument(amlodipine, now)).toBe(false);
    expect(isNewDocument(card, now)).toBe(false);
  });
});

describe("a document's page", () => {
  it("heads it with the facility and when it was added", () => {
    expect(documentHeadingLine(fbc, now)).toBe("ABC Hospital · Today, 9:12 AM");
    expect(paperLine(fbc)).toBe("Collected 25 Sep 2026, 8:12 AM · Ordered by Dr. Adaeze Okafor");
    expect(paperLine(amlodipine)).toBe("Prescribed by Dr. Adaeze Okafor");
    expect(outsideRange(fbc)).toBe(1);
  });
});

describe("uploadProblem", () => {
  const file = (type: string, bytes: number) => new File([new Uint8Array(bytes)], "file", { type });

  it("takes a PDF or a photo (JPG, PNG, WebP, HEIC) up to 10 MB", () => {
    expect(uploadProblem(file("application/pdf", 2_000))).toBeNull();
    expect(uploadProblem(file("image/png", 2_000))).toBeNull();
    expect(uploadProblem(file("image/gif", 2_000))).toBe(
      "Choose a PDF, JPG, PNG, WebP or HEIC file.",
    );
    expect(uploadProblem(file("image/jpeg", 11 * 1024 * 1024))).toBe(
      "That file is over 10 MB. Choose a smaller one.",
    );
  });
});
