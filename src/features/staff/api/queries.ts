import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import {
  type AppointmentTimeframe,
  appointmentListSchema,
  staffDirectorySchema,
} from "@/features/staff/api/schemas";
import { request } from "@/lib/api";
import { type StaffRole, staffProfileSchema } from "@/lib/staff-profile";

// Pages every staff dashboard shares (settings, health personnel, appointments), on the real API.

export const staffKeys = {
  all: ["staff"] as const,
  profile: () => [...staffKeys.all, "profile"] as const,
  directory: (params: StaffDirectoryParams) => [...staffKeys.all, "directory", params] as const,
  appointments: (params: AppointmentParams) => [...staffKeys.all, "appointments", params] as const,
  doctors: () => [...staffKeys.all, "doctors"] as const,
};

/** The hospital's active doctors, to give an appointment to. */
export const doctorsQuery = () =>
  queryOptions({
    queryKey: staffKeys.doctors(),
    queryFn: async () => {
      const { items } = await request(staffDirectorySchema, {
        url: "/api/auth/staff",
        params: { role: "doctor", is_active: true, size: 100 },
      });
      return items.map(({ id, name }) => ({ id, name: `Dr. ${name}` }));
    },
  });

export const staffProfileQuery = () =>
  queryOptions({
    queryKey: staffKeys.profile(),
    queryFn: () => request(staffProfileSchema, { url: "/api/auth/staff/profile" }),
  });

export const STAFF_DIRECTORY_PAGE_SIZE = 10;

export type StaffDirectoryParams = { page: number; search: string; role: StaffRole | "all" };

/** The signed-in member’s facility’s staff; `search` matches a first or last name or an email. */
export const staffDirectoryQuery = ({ page, search, role }: StaffDirectoryParams) =>
  queryOptions({
    queryKey: staffKeys.directory({ page, search, role }),
    queryFn: () =>
      request(staffDirectorySchema, {
        url: "/api/auth/staff",
        params: {
          page,
          size: STAFF_DIRECTORY_PAGE_SIZE,
          search: search || undefined,
          role: role === "all" ? undefined : role,
        },
      }),
    placeholderData: keepPreviousData,
  });

export const APPOINTMENTS_PAGE_SIZE = 8;

/**
 * Whose routes a member's appointments are on: a hospital's (`/api/hospital-ops/appointments`)
 * or, for a lab's or radiology unit's staff, their unit's (`/api/lab/appointments`,
 * `/api/radiology/appointments`): unit staff get a 403 on the hospital's.
 */
export type AppointmentUnit = "hospital" | "lab" | "radiology";

export const appointmentsUrl = (unit: AppointmentUnit) =>
  unit === "hospital" ? "/api/hospital-ops/appointments" : `/api/${unit}/appointments`;

export type AppointmentParams = {
  unit: AppointmentUnit;
  /** "mine": the signed-in member's own; "hospital": every appointment (the admin or desk). */
  scope: "mine" | "hospital";
  timeframe: AppointmentTimeframe;
  page: number;
  search: string;
  /** Inclusive "YYYY-MM-DD" bounds on the scheduled day, or "" for none. */
  from: string;
  to: string;
};

export const appointmentListQuery = (params: AppointmentParams) =>
  queryOptions({
    queryKey: staffKeys.appointments(params),
    queryFn: () =>
      request(appointmentListSchema, {
        url: `${appointmentsUrl(params.unit)}${params.scope === "mine" ? "/staff" : ""}`,
        params: {
          timeframe: params.timeframe,
          page: params.page,
          size: APPOINTMENTS_PAGE_SIZE,
          search: params.search || undefined,
          scheduled_time_gte: params.from
            ? new Date(`${params.from}T00:00`).toISOString()
            : undefined,
          scheduled_time_lte: params.to
            ? new Date(`${params.to}T23:59:59`).toISOString()
            : undefined,
        },
      }),
    placeholderData: keepPreviousData,
  });
