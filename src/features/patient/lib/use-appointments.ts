import { useQuery } from "@tanstack/react-query";
import { bookingFacilitiesQuery } from "@/features/patient/api/appointments";
import { appointmentExtrasQuery } from "@/features/patient/api/pending-appointments";
import { appointmentByIdQuery, appointmentsQuery } from "@/features/patient/api/queries";
import { type AppointmentView, mergeAppointments } from "@/features/patient/lib/appointments";

/**
 * The patient's appointments with their extra details and where their hospitals are, soonest
 * first: `undefined` while they load. TODO(api): the extras come from `pending-appointments.ts`.
 */
export function useAppointments(): { data: AppointmentView[] | undefined; isError: boolean } {
  const appointments = useQuery(appointmentsQuery());
  const extras = useQuery(appointmentExtrasQuery());
  const hospitals = useQuery(bookingFacilitiesQuery());
  const isError = appointments.isError;
  if (!appointments.data) return { data: undefined, isError };
  // Without the extras or the hospitals (still loading, or failed) the appointments still show.
  if (!extras.data && !extras.isError) return { data: undefined, isError };
  if (!hospitals.data && !hospitals.isError) return { data: undefined, isError };
  return {
    data: mergeAppointments(appointments.data, extras.data ?? { details: [] }, hospitals.data),
    isError,
  };
}

/**
 * One appointment, from the list when it's there, else read by id: a guardian opening a
 * dependant's appointment from a notification. `null` once it's known not to exist.
 */
export function useAppointment(id: string): {
  data: AppointmentView | null | undefined;
  isError: boolean;
} {
  const list = useAppointments();
  const inList = list.data?.find((each) => each.id === id);
  const extras = useQuery(appointmentExtrasQuery());
  const hospitals = useQuery(bookingFacilitiesQuery());
  const one = useQuery({ ...appointmentByIdQuery(id), enabled: !!list.data && !inList });
  if (inList) return { data: inList, isError: false };
  if (!list.data) return { data: undefined, isError: list.isError };
  if (one.isError) return { data: null, isError: false };
  if (!one.data) return { data: undefined, isError: false };
  const [merged] = mergeAppointments([one.data], extras.data ?? { details: [] }, hospitals.data);
  return { data: merged ?? null, isError: false };
}
