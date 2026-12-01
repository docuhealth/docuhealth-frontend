import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path = "") => `${env.VITE_API_URL}/api/pending/patient/documents${path}`;

// TODO(api): demo documents for the patient (src/features/patient/api/pending-documents.ts).
// Only the mock dev server asks for these: 14 files from ABC Hospital, LUTH, Reddington Lab and
// Reddington Hospital, two of them uploaded by the patient. Uploading adds one here, in memory,
// until the page reloads.

const daysAgo = (days: number, hour = 10, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

type DemoDocument = {
  id: string;
  title: string;
  kind: "result" | "prescription" | "immunisation" | "report" | "imaging" | "bill" | "upload";
  subtype: string | null;
  facility: string | null;
  facilityArea: string | null;
  department: string | null;
  orderedBy: string | null;
  addedAt: string;
  collectedAt: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  sizeBytes: number | null;
  values: {
    name: string;
    value: string;
    unit: string;
    flag: "normal" | "low" | "high";
    low: string | null;
    high: string | null;
  }[];
  summary: string | null;
};

const base = {
  subtype: null,
  facilityArea: null,
  department: null,
  orderedBy: null,
  collectedAt: null,
  verifiedBy: null,
  verifiedAt: null,
  sizeBytes: null,
  values: [],
  summary: null,
} satisfies Partial<DemoDocument>;

const abc = { facility: "ABC Hospital", facilityArea: "Ikeja" };
const luth = { facility: "Lagos University Teaching Hospital", facilityArea: "Idi-Araba" };
const reddingtonLab = { facility: "Reddington Lab", facilityArea: "Victoria Island" };
const reddington = { facility: "Reddington Hospital", facilityArea: "Victoria Island" };

const documents: DemoDocument[] = [
  {
    ...base,
    ...abc,
    id: "doc-fbc",
    title: "Full Blood Count",
    kind: "result",
    subtype: "Haematology",
    department: "Laboratory",
    orderedBy: "Dr. Adaeze Okafor",
    addedAt: daysAgo(0, 9, 12),
    collectedAt: daysAgo(0, 8, 12),
    verifiedBy: "Lab Scientist B. Adeyemi",
    verifiedAt: daysAgo(0, 9, 5),
    values: [
      { name: "Haemoglobin", value: "12.8", unit: "g/dL", flag: "low", low: "13.0", high: "17.0" },
      {
        name: "White cell count",
        value: "6.2",
        unit: "×10⁹/L",
        flag: "normal",
        low: "4.0",
        high: "11.0",
      },
      { name: "Platelets", value: "245", unit: "×10⁹/L", flag: "normal", low: "150", high: "400" },
      {
        name: "Red cell count",
        value: "4.6",
        unit: "×10¹²/L",
        flag: "normal",
        low: "4.5",
        high: "5.9",
      },
      {
        name: "Haematocrit",
        value: "0.41",
        unit: "L/L",
        flag: "normal",
        low: "0.40",
        high: "0.52",
      },
      { name: "MCV", value: "88", unit: "fL", flag: "normal", low: "80", high: "100" },
    ],
  },
  {
    ...base,
    ...abc,
    id: "doc-amlodipine",
    title: "Amlodipine 10 mg",
    kind: "prescription",
    department: "Pharmacy",
    orderedBy: "Dr. Adaeze Okafor",
    addedAt: daysAgo(4, 11, 30),
    summary:
      "Take one tablet by mouth every morning. 30 tablets, 2 refills. The dose went up from 5 mg to bring your blood pressure to target.",
  },
  {
    ...base,
    ...luth,
    id: "doc-discharge",
    title: "Discharge summary",
    kind: "report",
    subtype: "Internal Medicine",
    department: "Internal Medicine",
    orderedBy: "Dr. Tunde Bakare",
    addedAt: daysAgo(17, 15, 0),
    verifiedBy: "Dr. Tunde Bakare",
    verifiedAt: daysAgo(17, 15, 0),
    summary:
      "Admitted for 3 days with severe malaria and treated with IV artesunate, then oral artemether-lumefantrine. Discharged well. Finish the tablets and come back if the fever returns.",
  },
  {
    ...base,
    ...luth,
    id: "doc-receipt-luth",
    title: "Receipt · ₦40,000",
    kind: "bill",
    department: "Accounts",
    addedAt: daysAgo(22, 13, 45),
    summary: "Paid by card for admission (3 nights), medicines and laboratory tests.",
  },
  {
    ...base,
    ...abc,
    id: "doc-vaccination",
    title: "Vaccination record",
    kind: "immunisation",
    department: "Immunisation clinic",
    addedAt: daysAgo(48, 10, 0),
    verifiedBy: "Nurse F. Bello",
    verifiedAt: daysAgo(48, 10, 0),
    summary: "Tetanus-diphtheria (Td) booster, left arm, batch TD-2291. Next booster in 10 years.",
  },
  {
    ...base,
    ...abc,
    id: "doc-chest-xray",
    title: "Chest X-ray report",
    kind: "imaging",
    subtype: "Radiology",
    department: "Radiology",
    orderedBy: "Dr. Adaeze Okafor",
    addedAt: daysAgo(73, 14, 20),
    verifiedBy: "Dr. K. Eze, Radiologist",
    verifiedAt: daysAgo(73, 16, 0),
    summary:
      "Clear lung fields. Normal heart size. No fluid or collapse. Impression: normal chest X-ray.",
  },
  {
    ...base,
    id: "doc-insurance-card",
    title: "Insurance card.pdf",
    kind: "upload",
    facility: null,
    facilityArea: null,
    addedAt: daysAgo(88, 18, 5),
    sizeBytes: 1_200_000,
  },
  {
    ...base,
    ...reddingtonLab,
    id: "doc-lipids",
    title: "Lipid profile",
    kind: "result",
    subtype: "Chemistry",
    department: "Laboratory",
    orderedBy: "Dr. Adaeze Okafor",
    addedAt: daysAgo(100, 12, 0),
    collectedAt: daysAgo(100, 8, 30),
    verifiedBy: "Lab Scientist O. Nwosu",
    verifiedAt: daysAgo(100, 11, 40),
    values: [
      {
        name: "Total cholesterol",
        value: "5.6",
        unit: "mmol/L",
        flag: "high",
        low: null,
        high: "5.2",
      },
      { name: "LDL", value: "3.1", unit: "mmol/L", flag: "normal", low: null, high: "3.4" },
      { name: "HDL", value: "1.3", unit: "mmol/L", flag: "normal", low: "1.0", high: null },
      {
        name: "Triglycerides",
        value: "1.5",
        unit: "mmol/L",
        flag: "normal",
        low: null,
        high: "1.7",
      },
    ],
  },
  {
    ...base,
    ...reddington,
    id: "doc-metformin",
    title: "Metformin 500 mg",
    kind: "prescription",
    department: "Pharmacy",
    orderedBy: "Dr. Ifeoma Chukwu",
    addedAt: daysAgo(120, 10, 15),
    summary: "Take one tablet twice a day with meals. 60 tablets, 5 refills.",
  },
  {
    ...base,
    ...reddingtonLab,
    id: "doc-receipt-reddington",
    title: "Receipt · ₦12,500",
    kind: "bill",
    department: "Accounts",
    addedAt: daysAgo(100, 12, 5),
    summary: "Paid by transfer for a lipid profile.",
  },
  {
    ...base,
    ...abc,
    id: "doc-hba1c",
    title: "HbA1c",
    kind: "result",
    subtype: "Chemistry",
    department: "Laboratory",
    orderedBy: "Dr. Adaeze Okafor",
    addedAt: daysAgo(160, 13, 0),
    collectedAt: daysAgo(160, 9, 0),
    verifiedBy: "Lab Scientist B. Adeyemi",
    verifiedAt: daysAgo(160, 12, 30),
    values: [{ name: "HbA1c", value: "6.1", unit: "%", flag: "high", low: null, high: "5.7" }],
  },
  {
    ...base,
    id: "doc-old-results",
    title: "Old lab results.jpg",
    kind: "upload",
    facility: null,
    facilityArea: null,
    addedAt: daysAgo(200, 20, 10),
    sizeBytes: 850_000,
  },
  {
    ...base,
    ...reddington,
    id: "doc-referral",
    title: "Referral letter",
    kind: "report",
    subtype: "Cardiology",
    department: "General Outpatients",
    orderedBy: "Dr. Ifeoma Chukwu",
    addedAt: daysAgo(240, 11, 0),
    summary:
      "Referred to cardiology at ABC Hospital for review of raised blood pressure despite treatment.",
  },
  {
    ...base,
    ...luth,
    id: "doc-hepatitis-b",
    title: "Hepatitis B certificate",
    kind: "immunisation",
    department: "Immunisation clinic",
    addedAt: daysAgo(400, 9, 30),
    verifiedBy: "Nurse A. Okon",
    verifiedAt: daysAgo(400, 9, 30),
    summary: "Hepatitis B vaccine, 3 doses completed. Protected; no booster needed.",
  },
];

let uploads = 0;

export const patientDocumentHandlers = [
  http.get(api(), () =>
    HttpResponse.json([...documents].sort((a, b) => b.addedAt.localeCompare(a.addedAt))),
  ),

  http.post(api(), async ({ request }) => {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) {
      return HttpResponse.json({ detail: "Choose a file to upload." }, { status: 400 });
    }
    uploads += 1;
    const document: DemoDocument = {
      ...base,
      id: `doc-upload-${uploads}`,
      title: file.name,
      kind: "upload",
      facility: null,
      facilityArea: null,
      addedAt: new Date().toISOString(),
      sizeBytes: file.size,
    };
    documents.unshift(document);
    return HttpResponse.json(document, { status: 201 });
  }),
];
