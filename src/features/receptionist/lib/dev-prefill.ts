import { env } from "@/env";
import type {
  BookAppointmentValues,
  CancelAppointmentInput,
  ChildDetailsInput,
  LinkGuardianInput,
  RegisterPatientInput,
} from "@/features/receptionist/lib/schemas";
import { toIsoDate } from "@/lib/date-input";

/**
 * Sample answers so the receptionist's forms can be clicked through on the dev server. Never
 * applies to production builds, whatever VITE_PREFILL_FORMS says.
 */
const enabled = import.meta.env.DEV && env.VITE_PREFILL_FORMS;

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);

export const devPrefill = enabled
  ? {
      // Adeola Williams in the mock data.
      checkIn: { hin: "123-345-678-9000" },
      // Register patient → Kid: Adeola brings her son Samuel (6), who's already on record.
      registerKind: "kid" as const,
      guardianHin: "123-345-678-9000",
      childHin: "123-345-678-9100",
      // 123456 is the code the mock API accepts.
      registerPatient: {
        firstName: "Bola",
        lastName: "Adekunle",
        otherName: "Funmilayo",
        gender: "female",
        dateOfBirth: "1990-04-12",
        email: "bola.adekunle@email.com",
        phone: "+234-803-111-2233",
        verifyBy: "phone",
        street: "12 Allen Avenue",
        city: "Ikeja",
        state: "Lagos",
        country: "Nigeria",
        emergencyName: "Tunde Adekunle",
        emergencyPhone: "0802 345 6789",
        code: "123456",
        nin: "12345678901",
        password: "Welcome123!",
        confirmPassword: "Welcome123!",
      } satisfies RegisterPatientInput,
      bookAppointment: {
        date: toIsoDate(tomorrow),
        time: "10:30",
        note: "Review blood test results.",
        // Dr. Sarah Adeyemi in the mock data.
        staff: "staff-2",
      } satisfies BookAppointmentValues,
      // A new guardian (look up 999-999-999-9900 to reach "No guardian found"); 123456 verifies.
      registerGuardian: {
        firstName: "Adaeze",
        lastName: "Okafor",
        otherName: "",
        gender: "female",
        dateOfBirth: "1988-09-30",
        email: "",
        phone: "0803 412 7781",
        verifyBy: "phone",
        street: "12 Allen Avenue",
        city: "Ikeja",
        state: "Lagos",
        country: "Nigeria",
        emergencyName: "Tunde Adekunle",
        emergencyPhone: "0802 345 6789",
        code: "123456",
        nin: "12345678901",
        password: "Welcome123!",
        confirmPassword: "Welcome123!",
      } satisfies RegisterPatientInput,
      childDetails: {
        firstName: "Chidi",
        lastName: "Okafor",
        dateOfBirth: "2019-03-14",
        gender: "male",
      } satisfies ChildDetailsInput,
      linkGuardian: {
        relationship: "mother",
        confirmedBy: "birth_certificate",
        confirmedByOther: "",
        primaryContact: true,
        canConsentToTreatment: true,
      } satisfies LinkGuardianInput,
      cancelAppointment: {
        reason: "schedule_conflict",
        details: "",
      } satisfies CancelAppointmentInput,
    }
  : undefined;
