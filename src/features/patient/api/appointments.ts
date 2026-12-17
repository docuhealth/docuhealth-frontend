import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { appointmentExtrasQuery } from "@/features/patient/api/pending-appointments";
import { appointmentsQuery } from "@/features/patient/api/queries";
import { appointmentStatuses } from "@/features/patient/api/schemas";
import { actingHeaders } from "@/features/patient/lib/acting-for";
import { paginated, request } from "@/lib/api";
import { optionalText, text } from "@/lib/staff-profile";

// Booking, rescheduling and cancelling on the real API (`/api/hospital-ops/appointments/request`
// and `…/mine/<sqid>/…`; the 15 Dec appointments handoff), with the facilities (hospitals, labs
// and radiology units) and staff a patient can book with. Each call is for whoever is being
// viewed (`X-Acting-For`; a proxy needs the "book" power). Free times, departments and fees are
// still TODO(api), in `pending-appointments.ts`.

const APPOINTMENTS_URL = "/api/hospital-ops/appointments";

/** Where a bookable hospital is: "14 Allen Avenue, Ikeja, Lagos" (no country for Nigeria). */
const addressOf = (parts: (string | null)[], country: string | null) =>
  [...parts, country && !/^(nigeria|ng)$/i.test(country) ? country : null]
    .filter(Boolean)
    .join(", ") || null;

/** The kinds of facility a patient can book at. */
const BOOKABLE_TYPES = ["hospital", "laboratory", "radiology"];

/** `PublicFacility`: a facility as a patient sees it when choosing where to book. */
const publicHospitalSchema = z
  .object({
    sqid: z.string(),
    type: optionalText,
    name: text,
    phone: optionalText,
    street: optionalText,
    city: optionalText,
    state: optionalText,
    country: optionalText,
    profile_image: optionalText,
    bg_image: optionalText,
  })
  .transform((hospital) => ({
    id: hospital.sqid,
    /** "hospital", "laboratory" or "radiology". */
    type: hospital.type,
    name: hospital.name || hospital.sqid,
    phone: hospital.phone,
    /** The town: "ABC Hospital, Ikeja". */
    area: hospital.city,
    /** "Ikeja, Lagos". */
    location: addressOf([hospital.city, hospital.state], hospital.country),
    /** "14 Allen Avenue, Ikeja, Lagos". */
    address: addressOf([hospital.street, hospital.city, hospital.state], hospital.country),
    photoUrl: hospital.bg_image ?? hospital.profile_image,
  }));
export type BookableHospital = z.output<typeof publicHospitalSchema>;

/**
 * `GET /api/auth/facilities/public`: the active hospitals, labs and radiology units a patient can
 * book at (not pharmacies), by name, with where they are. TODO(api): reads the first 100; the
 * list takes `search`, for when there are more.
 */
export const bookingFacilitiesQuery = () =>
  queryOptions({
    queryKey: ["patient", "booking-facilities"] as const,
    queryFn: () =>
      request(paginated(publicHospitalSchema), {
        url: "/api/auth/facilities/public",
        params: { page: 1, size: 100 },
      }),
    select: ({ items }): BookableHospital[] =>
      items
        .filter((facility) => !facility.type || BOOKABLE_TYPES.includes(facility.type))
        .toSorted((a, b) => a.name.localeCompare(b.name)),
    staleTime: 5 * 60_000,
  });

/** The bookable hospital a facility is: by its sqid when known, else by its name. */
export function hospitalOf(
  hospitals: BookableHospital[] | undefined,
  facility: { id?: string | null; name?: string | null },
) {
  return (
    hospitals?.find((hospital) => !!facility.id && hospital.id === facility.id) ??
    hospitals?.find((hospital) => !!facility.name && hospital.name === facility.name) ??
    null
  );
}

const roleLabels: Record<string, string> = {
  doctor: "Doctor",
  nurse: "Nurse",
  receptionist: "Receptionist",
  lab_scientist: "Lab scientist",
  pharmacist: "Pharmacist",
  radiologist: "Radiologist",
  radiographer: "Radiographer",
};

const bookableStaffSchema = z.object({
  sqid: z.string(),
  firstname: text,
  lastname: text,
  role: optionalText,
  specialization: optionalText,
});

/**
 * `GET /api/auth/facilities/<sqid>/staff`: the people a patient can book with at a facility (its
 * own staff only: a hospital's lab is booked through the lab's own sqid). TODO(api): reads the
 * first 100; the list takes `search` (name or specialization).
 */
export const bookableStaffQuery = (facilityId: string) =>
  queryOptions({
    queryKey: ["patient", "booking-staff", facilityId] as const,
    queryFn: () =>
      request(paginated(bookableStaffSchema), {
        url: `/api/auth/facilities/${encodeURIComponent(facilityId)}/staff`,
        params: { page: 1, size: 100 },
      }),
    select: ({ items }) =>
      items.map((person) => {
        const name = [person.firstname, person.lastname].filter(Boolean).join(" ");
        return {
          id: person.sqid,
          name: person.role === "doctor" ? `Dr. ${name}` : name,
          specialty:
            person.specialization || (person.role ? (roleLabels[person.role] ?? null) : null),
        };
      }),
    enabled: !!facilityId,
    staleTime: 5 * 60_000,
  });

/** `BookAppointmentRead`: what was booked. It has no sqid or status (a new one is `pending`). */
const bookingSchema = z.object({
  scheduled_time: z.string(),
  type: optionalText,
  note: optionalText,
  facility: z.string().nullish(),
});

export type BookingRequest = {
  /** The facility's sqid. */
  facilityId: string;
  /** The sqid of the staff member to see; "" when none could be chosen. */
  staffId: string;
  /** What the visit is for, e.g. "Follow-up" (the API's `type`, at most 20 characters). */
  reason: string;
  note: string;
  /** ISO. */
  at: string;
};

/** The booking, and its id once the patient's appointments have been read again. */
export type Booked = { at: string; facilityId: string; id: string | null };

/** After any change: the patient's appointments and their extras both move. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: appointmentsQuery().queryKey }),
      queryClient.invalidateQueries({ queryKey: appointmentExtrasQuery().queryKey }),
    ]);
}

const sameTime = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();

/**
 * Book an appointment (`POST /request`) with someone from the facility's staff list; it starts
 * `pending` until the facility confirms it. The reply has no sqid, so the appointments are read
 * again to find it.
 */
export function useBookAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (booking: BookingRequest): Promise<Booked> => {
      if (!booking.staffId) throw new Error("Choose who you’d like to see.");
      const booked = await request(bookingSchema, {
        method: "POST",
        url: `${APPOINTMENTS_URL}/request`,
        headers: actingHeaders(),
        data: {
          facility: booking.facilityId,
          staff: booking.staffId,
          scheduled_time: booking.at,
          type: booking.reason.slice(0, 20) || undefined,
          note: booking.note || undefined,
        },
      });
      const { items } = await queryClient.fetchQuery({ ...appointmentsQuery(), staleTime: 0 });
      const found = items.find(
        (each) =>
          sameTime(each.at, booked.scheduled_time) && each.facilityId === booking.facilityId,
      );
      return { at: booked.scheduled_time, facilityId: booking.facilityId, id: found?.id ?? null };
    },
    onSuccess: useRefresh(),
  });
}

const rescheduledSchema = z.object({
  sqid: z.string(),
  status: z.enum(appointmentStatuses),
  scheduled_time: z.string(),
});

/**
 * Move an appointment to `at` (ISO). A confirmed one goes back to `pending`, for the facility to
 * confirm the new time. The booking's note is left as it is.
 */
export function useRescheduleAppointment() {
  return useMutation({
    mutationFn: ({ id, at, reason }: { id: string; at: string; reason?: string }) =>
      request(rescheduledSchema, {
        method: "PATCH",
        url: `${APPOINTMENTS_URL}/mine/${encodeURIComponent(id)}/reschedule`,
        headers: actingHeaders(),
        data: { scheduled_time: at, reschedule_reason: reason || undefined },
      }),
    onSuccess: useRefresh(),
  });
}

/** Cancel an appointment, with the patient's reason if they gave one. */
export function useCancelAppointment() {
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string | null }) =>
      request(z.object({ sqid: z.string(), status: z.string() }), {
        method: "POST",
        url: `${APPOINTMENTS_URL}/mine/${encodeURIComponent(id)}/cancel`,
        headers: actingHeaders(),
        data: reason ? { cancellation_reason: reason } : {},
      }),
    onSuccess: useRefresh(),
  });
}
