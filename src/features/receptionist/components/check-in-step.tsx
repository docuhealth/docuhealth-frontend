import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialogBody, FormDialogFooter } from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldSet, FieldLegend } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { AppointmentDueError, useCheckIn } from "@/features/receptionist/api/mutations";
import { dueAppointmentsQuery } from "@/features/receptionist/api/queries";
import type { DueAppointment } from "@/features/receptionist/api/schemas";
import { getErrorMessage } from "@/lib/api";
import { formatTime } from "@/lib/format";

const SKIP = "skip";

/**
 * Checking a patient in. If they have an appointment due now (from 30 minutes ago to an hour
 * ahead), the receptionist picks the one they came for, which completes it, or says they're here
 * for something else (the appointment is left, and becomes missed 30 minutes after its time).
 * With nothing due they're simply checked in.
 */
export function CheckInStep({
  patient,
  onDone,
  onBack,
}: {
  patient: { hin: string; name: string };
  onDone: () => void;
  /** Back to the step before (finding the patient); without it the left button closes. */
  onBack?: () => void;
}) {
  const due = useQuery(dueAppointmentsQuery(patient.hin));
  const checkIn = useCheckIn();
  // Due appointments the check-in itself turned up (one came due while the dialog was open).
  const [turnedUp, setTurnedUp] = useState<DueAppointment[] | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const appointments = turnedUp ?? due.data ?? [];
  const picked = choice ?? appointments[0]?.id ?? null;

  const submit = () => {
    setError(null);
    checkIn.mutate(
      { hin: patient.hin, appointment: appointments.length ? picked : null },
      {
        onSuccess: () => {
          toast.success(`${patient.name} is checked in.`);
          onDone();
        },
        onError: (failure) => {
          if (failure instanceof AppointmentDueError) {
            setTurnedUp(failure.due);
            setChoice(null);
            setError("An appointment is due now. Choose what they came for.");
            return;
          }
          setError(getErrorMessage(failure));
        },
      },
    );
  };

  return (
    <>
      <FormDialogBody minHeight="28rem" className="gap-5">
        <p className="type-body-sm-regular text-fg-body">
          Checking in <span className="type-body-sm-medium text-fg-heading">{patient.name}</span>.
        </p>
        {due.isPending && !turnedUp ? (
          <Spinner className="mx-auto mt-6 size-6 text-fg-caption" />
        ) : due.isError && !turnedUp ? (
          <p className="type-body-sm-regular text-error-500">
            We couldn’t check for their appointments. {getErrorMessage(due.error)}
          </p>
        ) : appointments.length === 0 ? (
          <p className="type-body-sm-regular text-fg-caption">
            No appointment is due now, so they’ll join the queue as a walk-in.
          </p>
        ) : (
          <FieldSet>
            <FieldLegend variant="label">Which visit is this?</FieldLegend>
            <RadioGroup
              value={picked ?? ""}
              onValueChange={setChoice}
              className="flex flex-col gap-3"
            >
              {appointments.map((appointment) => (
                <Field
                  key={appointment.id}
                  orientation="horizontal"
                  className="items-start rounded-xl border bg-card px-4 py-3"
                >
                  <RadioGroupItem value={appointment.id} id={`due-${appointment.id}`} />
                  <FieldLabel htmlFor={`due-${appointment.id}`} className="flex-col items-start">
                    <span className="type-body-sm-medium text-fg-heading">
                      {formatTime(new Date(appointment.at))} · {appointment.reason}
                    </span>
                    <span className="type-caption text-fg-caption">
                      {appointment.with ? `With ${appointment.with}` : "Nobody booked yet"}
                    </span>
                  </FieldLabel>
                </Field>
              ))}
              <Field orientation="horizontal" className="items-start rounded-xl border px-4 py-3">
                <RadioGroupItem value={SKIP} id="due-skip" />
                <FieldLabel htmlFor="due-skip" className="flex-col items-start">
                  <span className="type-body-sm-medium text-fg-heading">
                    Here for something else
                  </span>
                  <span className="type-caption text-fg-caption">
                    The appointment stays booked, and is marked missed if they’re not checked in
                    from it within 30 minutes of its time.
                  </span>
                </FieldLabel>
              </Field>
            </RadioGroup>
          </FieldSet>
        )}
        {error && (
          <p role="alert" className="type-body-sm-regular text-error-500">
            {error}
          </p>
        )}
      </FormDialogBody>
      <FormDialogFooter onBack={onBack}>
        <Button
          className="h-11 px-5 type-body-sm-medium"
          disabled={checkIn.isPending || (due.isPending && !turnedUp)}
          onClick={submit}
        >
          {checkIn.isPending ? "Checking in…" : "Check in"}
        </Button>
      </FormDialogFooter>
    </>
  );
}
