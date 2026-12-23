import type { RequestHandler } from "msw";
import { admissionHandlers } from "@/mocks/admissions";
import { patientHandlers } from "@/mocks/patient";
import { patientAppointmentHandlers } from "@/mocks/patient-appointments";
import { patientPendingHandlers } from "@/mocks/patient-pending";
import { patientDocumentHandlers } from "@/mocks/patient-documents";
import { patientSettingsHandlers } from "@/mocks/patient-settings";
import { patientNotificationHandlers } from "@/mocks/patient-notifications";
import { patientSupportHandlers } from "@/mocks/patient-support";
import { supportTicketHandlers } from "@/mocks/support-tickets";
import { patientFamilyHandlers } from "@/mocks/patient-family";
import { patientProfileHandlers } from "@/mocks/patient-profiles";
import { patientBillHandlers } from "@/mocks/patient-bills";
import { patientSubscriptionHandlers } from "@/mocks/patient-subscription";
import { patientSharingHandlers } from "@/mocks/patient-sharing";
import { patientHealthHandlers } from "@/mocks/patient-health";
import { patientHealthRecordHandlers } from "@/mocks/patient-health-records";
import { patientFacilityHandlers } from "@/mocks/patient-facilities";
import { patientResultHandlers } from "@/mocks/patient-results";
import { patientLifeStageHandlers } from "@/mocks/patient-life-stage";
import { patientMessageHandlers } from "@/mocks/patient-messages";
import { patientRecordHandlers } from "@/mocks/patient-records";
import { auditLogHandlers } from "@/mocks/audit-logs";
import { authHandlers } from "@/mocks/auth";
import { careTaskHandlers } from "@/mocks/care-tasks";
import { clinicalHandlers } from "@/mocks/clinical";
import { dhAdminHandlers } from "@/mocks/dh-admin";
import { doctorHandlers } from "@/mocks/doctor";
import { doctorOrderHandlers } from "@/mocks/doctor-orders";
import { hospitalAdminHandlers } from "@/mocks/hospital-admin";
import { hospitalAdminSupportHandlers } from "@/mocks/hospital-admin-support";
import { labScientistHandlers } from "@/mocks/lab-scientist";
import { noteHandlers } from "@/mocks/notes";
import { nurseHandlers } from "@/mocks/nurse";
import { pharmacyHandlers } from "@/mocks/pharmacy";
import { radiologistHandlers } from "@/mocks/radiologist";
import { receptionistHandlers } from "@/mocks/receptionist";
import { staffHandlers } from "@/mocks/staff";

// Fake API endpoints for dev mode (VITE_ENABLE_MOCKS=true) and tests. Add one per endpoint
// with `http.get(\`${env.VITE_API_URL}/path\`, () => HttpResponse.json(...))`.
export const handlers: RequestHandler[] = [
  ...authHandlers,
  // Before the front desk's and records' `/api/patients/:hin/...` handlers.
  ...patientFamilyHandlers,
  ...patientLifeStageHandlers,
  // Before the demo patient's visit summaries: a dependant's come from here.
  ...patientProfileHandlers,
  ...admissionHandlers,
  ...auditLogHandlers,
  ...careTaskHandlers,
  ...clinicalHandlers,
  ...dhAdminHandlers,
  // Before the hospital's plans: a patient's are here.
  ...patientSubscriptionHandlers,
  ...hospitalAdminHandlers,
  ...hospitalAdminSupportHandlers,
  ...doctorHandlers,
  ...doctorOrderHandlers,
  ...receptionistHandlers,
  ...radiologistHandlers,
  ...labScientistHandlers,
  ...nurseHandlers,
  ...noteHandlers,
  ...pharmacyHandlers,
  ...patientHandlers,
  ...patientAppointmentHandlers,
  ...patientPendingHandlers,
  ...patientDocumentHandlers,
  ...patientSettingsHandlers,
  ...patientNotificationHandlers,
  ...patientSupportHandlers,
  ...supportTicketHandlers,
  ...patientBillHandlers,
  ...patientSharingHandlers,
  ...patientHealthHandlers,
  ...patientHealthRecordHandlers,
  ...patientFacilityHandlers,
  ...patientResultHandlers,
  ...patientMessageHandlers,
  ...patientRecordHandlers,
  ...staffHandlers,
];
