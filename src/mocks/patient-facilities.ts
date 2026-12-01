import { HttpResponse, http } from "msw";
import { env } from "@/env";

const api = (path: string) => `${env.VITE_API_URL}/api/pending/patient${path}`;

// TODO(api): demo data for a facility's page (src/features/patient/api/pending-facilities.ts):
// address, phone, hours and the documents that aren't visit summaries. Only the mock dev server
// asks for these. Facilities match the demo patient's in src/mocks/patient.ts.

const daysAgo = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const details = [
  {
    name: "ABC Hospital",
    address: "14 Allen Avenue, Ikeja, Lagos",
    phone: "+234 803 555 0142",
    hours: "Mon – Sat · 8:00am – 6:00pm",
    hoursNote: "Outpatient hours · Emergency open 24/7",
    documents: [
      {
        id: "abc-referral",
        title: "Referral letter",
        kind: "Referral",
        at: daysAgo(5, 11),
        by: "Dr. Adaeze Okafor",
      },
      {
        id: "abc-discharge",
        title: "Discharge summary",
        kind: "Report",
        at: daysAgo(398),
        by: "Dr. Adaeze Okafor",
      },
    ],
  },
  {
    name: "LUTH",
    address: "Ishaga Road, Idi-Araba, Lagos",
    phone: "+234 1 774 1234",
    hours: "Mon – Fri · 8:00am – 4:00pm",
    hoursNote: "Outpatient hours · Emergency open 24/7",
    documents: [
      {
        id: "luth-discharge",
        title: "Discharge summary",
        kind: "Report",
        at: daysAgo(37),
        by: "Dr. Tunde Bello",
      },
    ],
  },
  {
    name: "Reddington Hospital",
    address: "12 Idowu Martins Street, Victoria Island, Lagos",
    phone: "+234 1 271 5341",
    hours: "Open 24 hours",
    hoursNote: "Emergency open 24/7",
    documents: [],
  },
  {
    name: "Reddington Lab",
    address: "Victoria Island, Lagos",
    phone: null,
    hours: "Mon – Sat · 7:00am – 5:00pm",
    hoursNote: null,
    documents: [],
  },
];

export const patientFacilityHandlers = [
  http.get(api("/facilities/details"), () => HttpResponse.json(details)),
];
