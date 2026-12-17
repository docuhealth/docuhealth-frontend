import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { FormDialogBody, FormDialogFooter } from "@/components/dashboard/form-dialog";
import { DateInput } from "@/components/date-input";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { TimeInput } from "@/components/time-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PatientSummary } from "@/components/dashboard/patient-summary";
import { StaffPicker } from "@/features/receptionist/components/staff-picker";
import {
  type BookAppointmentValues,
  bookAppointmentSchema,
  rescheduleAppointmentSchema,
} from "@/features/receptionist/lib/schemas";

/** A place the desk can book at: the hospital itself, or one of its lab or radiology units. */
export type BookingPlace = { id: string; name: string; type: string };

const placeKinds: Record<string, string> = { laboratory: "Lab", radiology: "Radiology" };

/**
 * The appointment modals' form: the patient, then (with `askStaff`, when booking) where, when
 * the hospital has units to choose from (`places`, the hospital first), and who they'll see
 * there, a date and time from now on and an optional note. Used to book an appointment and to
 * move one; `onSubmit` gets the time as ISO, and the facility's sqid ("" for the hospital).
 */
export function AppointmentForm({
  patient,
  defaultValues,
  submitLabel,
  pending,
  onSubmit,
  onBack,
  backLabel,
  patientAction,
  askStaff = false,
  places = [],
}: {
  patient: { name: string; hin: string; phone?: string | null; email?: string | null };
  defaultValues: BookAppointmentValues;
  submitLabel: string;
  pending: boolean;
  onSubmit: (appointment: { at: string; note: string; staff: string; facility: string }) => void;
  /** Replaces the footer's Cancel with a button back to the step before. */
  onBack?: () => void;
  backLabel?: string;
  /** Goes beside the patient, e.g. a button to pick someone else. */
  patientAction?: ReactNode;
  /** Booking: the API needs the staff member the patient will see. */
  askStaff?: boolean;
  places?: BookingPlace[];
}) {
  // Midnight today: earlier days can't be picked.
  const [today] = useState(() => new Date(new Date().setHours(0, 0, 0, 0)));
  const form = useForm<BookAppointmentValues>({
    resolver: zodResolver(askStaff ? bookAppointmentSchema : rescheduleAppointmentSchema),
    defaultValues,
  });
  const { errors } = form.formState;
  const facility = useWatch({ control: form.control, name: "facility" }) ?? "";
  const hospitalId = places[0]?.id ?? "";
  // The hospital's own staff come from its staff list; a unit's from the unit's.
  const unitId = facility && facility !== hospitalId ? facility : null;

  return (
    <form
      onSubmit={form.handleSubmit(({ date, time, note, staff, facility: place }) =>
        onSubmit({
          at: new Date(`${date}T${time}`).toISOString(),
          note,
          staff,
          facility: place || hospitalId,
        }),
      )}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <FormDialogBody>
        <PatientSummary patient={patient} action={patientAction} />

        {askStaff && places.length > 1 && (
          <Controller
            name="facility"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="appointmentFacility">Where</FieldLabel>
                <Select
                  items={Object.fromEntries(
                    places.map((place) => [
                      place.id,
                      placeKinds[place.type]
                        ? `${placeKinds[place.type]} · ${place.name}`
                        : place.name,
                    ]),
                  )}
                  value={field.value || hospitalId}
                  onValueChange={(next) => {
                    field.onChange(next ?? "");
                    // Someone at the old place can't be booked at the new one.
                    form.setValue("staff", "");
                  }}
                >
                  <SelectTrigger id="appointmentFacility" className="w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {places.map((place) => (
                      <SelectItem key={place.id} value={place.id}>
                        {placeKinds[place.type]
                          ? `${placeKinds[place.type]} · ${place.name}`
                          : place.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
        )}

        {askStaff && (
          <Controller
            name="staff"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="appointmentStaff" className="gap-1">
                  Who they’ll see <RequiredMark />
                </FieldLabel>
                <StaffPicker
                  id="appointmentStaff"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                  facilityId={unitId}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Controller
            name="date"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="appointmentDate" className="gap-1">
                  Date <RequiredMark />
                </FieldLabel>
                <DateInput
                  ref={field.ref}
                  id="appointmentDate"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  min={today}
                  invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Controller
            name="time"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="appointmentTime" className="gap-1">
                  Time <RequiredMark />
                </FieldLabel>
                <TimeInput
                  ref={field.ref}
                  id="appointmentTime"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </div>

        <Field data-invalid={!!errors.note}>
          <FieldLabel htmlFor="appointmentNote">
            Add note <span className="font-normal text-fg-caption">(optional)</span>
          </FieldLabel>
          <Textarea
            id="appointmentNote"
            placeholder="Type here"
            aria-invalid={!!errors.note}
            className="min-h-28 bg-card"
            {...form.register("note")}
          />
          <FieldError errors={[errors.note]} />
        </Field>
      </FormDialogBody>

      <FormDialogFooter onBack={onBack} backLabel={backLabel}>
        <Button type="submit" loading={pending} className="h-11 px-5 type-heading-sm">
          {submitLabel}
        </Button>
      </FormDialogFooter>
    </form>
  );
}
