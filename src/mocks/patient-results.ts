import { demoScans } from "@/mocks/demo-scan";
import { storedFile } from "@/mocks/stored-file";
import { HttpResponse, http } from "msw";
import type { LabReport } from "@/features/patient/api/pending-results";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}${path}`;

// The demo patient's lab tests and scans (`GET /api/lab/test-order-items/mine`,
// `GET /api/radiology/orders/items/mine`), matching their visits in src/mocks/patient.ts: Full
// Blood Count and Lipid Profile at visit 7 (ABC Hospital), Creatinine and HbA1c at visit 6
// (Reddington Lab), a malaria RDT at visit 5 and a urinalysis at visit 4 (LUTH), and a vitamin D
// test the lab couldn't do. The scans' sqids are the pending scan records' ids (patient-pending.ts).
// TODO(api): the lab's extras for each test (src/features/patient/api/pending-results.ts), keyed by
// the test's sqid, are served at /api/pending/patient/results/reports.

const daysAgo = (days: number, hour = 10, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const blood = {
  laboratory: null,
  specimen: "Blood",
  method: null,
  orderedBy: null,
  receivedAt: null,
  about: null,
  qualitative: null,
  amendment: null,
};

const value = (
  name: string,
  reading: string,
  unit: string,
  low: string | null,
  high: string | null,
  flag: "normal" | "low" | "high" = "normal",
  extra: { about?: string; history?: { at: string; value: number }[] } = {},
) => ({
  name,
  value: reading,
  unit,
  flag,
  low,
  high,
  about: extra.about ?? null,
  history: extra.history ?? [],
});

const negative = (name: string) => value(name, "Negative", "", null, null);

type DemoTest = {
  visitId: string;
  test: string;
  /** How far the lab got: sample taken, testing, or results accepted. */
  stage: "collected" | "testing" | "ready";
  laboratory: string | null;
  specimen: string | null;
  method: string | null;
  orderedBy: string | null;
  collectedAt: string | null;
  receivedAt: string | null;
  resultedAt: string | null;
  about: string | null;
  values: ReturnType<typeof value>[];
  qualitative: LabReport["qualitative"];
  amendment: LabReport["amendment"];
  /** The list's `current_step` when it differs from what the stage says. */
  step?: string;
  rejection?: string;
};

const tests: DemoTest[] = [
  {
    ...blood,
    visitId: "7",
    test: "Full Blood Count",
    stage: "ready",
    laboratory: "ABC Hospital Laboratory",
    collectedAt: daysAgo(5, 8, 12),
    receivedAt: daysAgo(5, 8, 40),
    resultedAt: daysAgo(5, 14, 40),
    values: [
      value("Haemoglobin", "12.8", "g/dL", "13.0", "17.0", "low", {
        about:
          "Haemoglobin helps carry oxygen around your body. Your levels have been rising over your last few tests. Your doctor will check them at your next visit.",
        history: [
          { at: daysAgo(620), value: 10.2 },
          { at: daysAgo(390), value: 11.4 },
        ],
      }),
      value("White cell count", "6.2", "×10⁹/L", "4.0", "11.0"),
      value("Platelets", "245", "×10⁹/L", "150", "400"),
      value("Red cell count", "4.6", "×10¹²/L", "4.5", "5.9"),
      value("Haematocrit", "0.41", "L/L", "0.40", "0.52"),
      value("MCV", "88", "fL", "80", "100"),
    ],
  },
  {
    ...blood,
    visitId: "7",
    test: "Lipid Profile",
    stage: "testing",
    laboratory: "ABC Hospital Laboratory",
    specimen: "Blood (fasting)",
    collectedAt: daysAgo(0, 8, 40),
    receivedAt: daysAgo(0, 9, 15),
    resultedAt: null,
    about:
      "Total cholesterol, LDL, HDL and triglycerides to assess your cholesterol levels and overall heart health.",
    values: [],
  },
  {
    ...blood,
    visitId: "6",
    test: "Creatinine",
    stage: "ready",
    laboratory: "Reddington Lab",
    orderedBy: "Dr. Adaeze Okafor",
    collectedAt: daysAgo(12, 9, 5),
    resultedAt: daysAgo(12, 15, 30),
    values: [
      value("Creatinine", "88", "µmol/L", "62", "106", "normal", {
        about: "Creatinine shows how well your kidneys clear waste from your blood.",
        history: [{ at: daysAgo(400), value: 92 }],
      }),
    ],
  },
  {
    ...blood,
    visitId: "6",
    test: "HbA1c",
    stage: "ready",
    // As staging sometimes sends: an accepted result still at "sample collected".
    step: "sample_collected",
    laboratory: "Reddington Lab",
    orderedBy: "Dr. Adaeze Okafor",
    collectedAt: daysAgo(12, 9, 5),
    resultedAt: daysAgo(12, 16),
    values: [
      value("HbA1c", "5.6", "%", "4.0", "5.6", "normal", {
        about:
          "HbA1c shows your average blood sugar over the last 2–3 months. Yours is in the normal range.",
        history: [
          { at: daysAgo(800), value: 6.1 },
          { at: daysAgo(400), value: 5.9 },
        ],
      }),
    ],
  },
  {
    ...blood,
    visitId: "5",
    test: "Malaria parasite (RDT)",
    stage: "ready",
    laboratory: "LUTH Laboratory",
    method: "Rapid diagnostic test",
    collectedAt: daysAgo(36, 10, 2),
    resultedAt: daysAgo(36, 10, 30),
    values: [],
    qualitative: {
      result: "Negative",
      finding: "Not detected",
      normal: true,
      explanation:
        "No malaria parasites were found in your blood sample. A negative result is the expected result.",
    },
  },
  {
    ...blood,
    visitId: "4",
    test: "Urinalysis",
    stage: "ready",
    laboratory: "LUTH Laboratory",
    specimen: "Urine",
    collectedAt: daysAgo(46, 11),
    resultedAt: daysAgo(46, 15),
    values: [negative("Protein"), negative("Glucose"), negative("Leucocytes"), negative("Blood")],
    amendment: {
      at: daysAgo(30, 12),
      summary: "The lab updated one value after a re-check. You’re seeing the latest version.",
      changes: [{ name: "Protein", from: "Trace", to: "Negative" }],
      reason: "Sample re-tested",
      by: "Dr. Ife Okoro, LUTH",
    },
  },
];

const notDone: DemoTest = {
  ...blood,
  visitId: "6",
  test: "Vitamin D",
  stage: "collected",
  laboratory: "Reddington Lab",
  orderedBy: "Dr. Adaeze Okafor",
  collectedAt: daysAgo(12, 9, 5),
  resultedAt: null,
  values: [],
  step: "not_done",
  rejection: "The sample was damaged on the way to the lab. Please come back for a new one.",
};

const visits: Record<string, { hospital: string; at: string; doctor: string | null }> = {
  "7": { hospital: "ABC Hospital", at: daysAgo(5), doctor: "Dr. Adaeze Okafor" },
  "6": { hospital: "Reddington Lab", at: daysAgo(12), doctor: null },
  "5": { hospital: "LUTH", at: daysAgo(40), doctor: "Dr. Tunde Bello" },
  "4": { hospital: "LUTH", at: daysAgo(46), doctor: "Dr. Tunde Bello" },
};

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const itemId = (test: DemoTest) => `${test.visitId}-${slug(test.test)}`;

/** `PatientLabTestListItem`. */
function labItem(test: DemoTest) {
  const visit = visits[test.visitId] ?? { hospital: "ABC Hospital", at: daysAgo(5), doctor: null };
  const lab = test.laboratory ?? visit.hospital;
  const ready = test.stage === "ready";
  return {
    sqid: itemId(test),
    test_info: { sqid: `test-${slug(test.test)}`, name: test.test, category: null },
    facility_info: { name: lab, email: null, sqid: `lab-${slug(lab)}`, type: "laboratory" },
    ordered_at: visit.at,
    ordered_by: test.orderedBy ?? visit.doctor,
    visit_info: { hospital: visit.hospital, date: visit.at },
    current_step: test.step ?? (ready ? "result_ready" : "sample_collected"),
    steps: [
      { step: "ordered", at: visit.at },
      { step: "received_by_lab", at: test.receivedAt },
      { step: "sample_collected", at: test.collectedAt },
      { step: "result_ready", at: test.resultedAt },
    ],
    rejection_reason: test.rejection ?? null,
    result_info: ready
      ? {
          parameters_info: test.values.map((entry) => ({
            name: entry.name,
            unit: entry.unit,
            value: entry.value,
            ref_low: entry.low == null ? null : Number(entry.low),
            ref_high: entry.high == null ? null : Number(entry.high),
            ref_text: "",
          })),
          interpretation: null,
          clinical_correlation: null,
          comments: null,
        }
      : null,
  };
}

/** The lab's extras, which the API doesn't serve yet. */
const reportOf = (test: DemoTest) => ({
  item: itemId(test),
  specimen: test.specimen,
  method: test.method,
  about: test.about,
  values: test.values,
  qualitative: test.qualitative,
  amendment: test.amendment,
});

const radiology = (name: string) => ({
  name,
  email: null,
  sqid: `rad-${slug(name)}`,
  type: "radiology",
});

/** `PatientScanListItem`s; ids match the pending scan records (patient-pending.ts). */
const scans = [
  {
    sqid: "8-0",
    scan_info: { sqid: "scan-echo", name: "Echocardiogram" },
    facility_info: radiology("Reddington Hospital Radiology"),
    ordered_at: daysAgo(0, 8, 30),
    current_step: "image_collected",
    // As staging sometimes sends: a step passed without a time.
    steps: [
      { step: "ordered", at: daysAgo(0, 8, 30) },
      { step: "received", at: null },
      { step: "image_collected", at: daysAgo(0, 10) },
      { step: "result_ready", at: null },
    ],
    rejection_reason: null,
    result_info: null,
  },
  {
    sqid: "7-0",
    scan_info: { sqid: "scan-cxr", name: "Chest X-ray (PA view)" },
    facility_info: radiology("ABC Hospital Radiology"),
    ordered_at: daysAgo(5, 8, 30),
    current_step: "result_ready",
    steps: [
      { step: "ordered", at: daysAgo(5, 8, 30) },
      { step: "received", at: daysAgo(5, 8, 45) },
      { step: "image_collected", at: daysAgo(5, 9) },
      { step: "result_ready", at: daysAgo(4, 11) },
    ],
    rejection_reason: null,
    // Lists of text, as staging sends them.
    result_info: {
      findings: [
        "The lungs are clear bilaterally with no focal consolidation, effusion or pneumothorax.",
        "The cardiomediastinal silhouette is within normal limits. No bony abnormality is seen.",
      ],
      impression: [
        "No acute cardiopulmonary abnormality. Heart size is within normal limits. Lungs are clear.",
      ],
      recommendation: ["No follow-up imaging needed."],
      reporter_name: "Dr. Tunde Bello",
      reporter_specialty: "Radiologist",
      reported_at: daysAgo(4, 11),
      attachments: [...demoScans(2, "Chest X-ray"), storedFile("pdf"), storedFile("dcm")],
    },
  },
  {
    sqid: "4-0",
    scan_info: { sqid: "scan-us", name: "Abdominal ultrasound" },
    facility_info: radiology("LUTH Radiology"),
    ordered_at: daysAgo(46, 9),
    current_step: "result_ready",
    steps: [
      { step: "ordered", at: daysAgo(46, 9) },
      { step: "received", at: daysAgo(46, 9, 20) },
      { step: "image_collected", at: daysAgo(46, 10) },
      { step: "result_ready", at: daysAgo(45) },
    ],
    rejection_reason: null,
    result_info: {
      findings:
        "Both kidneys are normal in size and echotexture with no hydronephrosis or calculi. The bladder is well filled with a smooth wall.",
      impression: "Normal kidneys and bladder. No stones or obstruction.",
      recommendation: null,
      reporter_name: "Dr. Kemi Lawal",
      reporter_specialty: "Radiologist",
      reported_at: daysAgo(45),
      attachments: [...demoScans(6, "Ultrasound"), storedFile("mp4")],
    },
  },
  {
    sqid: "1-0",
    scan_info: { sqid: "scan-echo-old", name: "Echocardiogram" },
    facility_info: radiology("Reddington Hospital Radiology"),
    ordered_at: daysAgo(1250, 9),
    current_step: "result_ready",
    steps: [
      { step: "ordered", at: null },
      { step: "received", at: null },
      { step: "image_collected", at: null },
      { step: "result_ready", at: daysAgo(1249) },
    ],
    rejection_reason: null,
    result_info: {
      findings: "Normal left ventricular size and function. No valve disease.",
      impression: "Normal heart structure and function.",
      recommendation: null,
      reporter_name: "Dr. Femi Ade",
      reporter_specialty: "Cardiologist",
      reported_at: daysAgo(1249),
      attachments: [],
    },
  },
];

const allTests: DemoTest[] = [...tests, notDone];

const page = <T>(results: T[]) =>
  HttpResponse.json({ count: results.length, next: null, previous: null, results });

/**
 * The demo scans list. NOTE: the radiologist's `/api/radiology/orders/items/:sqid` handler
 * (mocks/radiologist.ts) is registered first and also matches `/mine`, so tests put this one first
 * with `server.use`.
 */
export const patientScanListHandler = http.get(api("/api/radiology/orders/items/mine"), () =>
  page(scans),
);

export const patientResultHandlers = [
  http.get(api("/api/lab/test-order-items/mine"), () => page(allTests.map(labItem))),
  patientScanListHandler,
  http.get(api("/api/pending/patient/results/reports"), () =>
    HttpResponse.json(allTests.map(reportOf)),
  ),
];
