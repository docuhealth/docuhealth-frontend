import { useState } from "react";
import { type Control, Controller } from "react-hook-form";
import { DateInput } from "@/components/date-input";
import { RequiredMark } from "@/components/required-mark";
import { TimeInput } from "@/components/time-input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { canEditDischargeTime, type DischargeTime, dischargeMoment } from "@/lib/discharge-time";
import { formatDateCommaTime } from "@/lib/format";

/**
 * When the patient was discharged, on a form with a `dischargedAt`: starts at the current date and
 * time, and staff can change it. Until the API takes it, it only shows what will be recorded.
 */
export function DischargeTimeField({ control: formControl }: { control: unknown }) {
  // Each form has more fields than this one, which only touches `dischargedAt`.
  const control = formControl as Control<{ dischargedAt: DischargeTime }>;
  const [today] = useState(() => new Date());

  if (!canEditDischargeTime()) {
    return (
      <Controller
        name="dischargedAt"
        control={control}
        render={({ field }) => (
          <div className="flex flex-col gap-1 rounded-lg bg-surface px-4 py-3">
            <span className="type-caption text-fg-caption">Discharge date and time</span>
            <span className="type-body-sm-medium text-fg-heading">
              {formatDateCommaTime(dischargeMoment(field.value))}
            </span>
            <span className="type-caption text-fg-caption">
              Recorded automatically. Changing it is coming soon.
            </span>
          </div>
        )}
      />
    );
  }

  return (
    <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
      <Controller
        name="dischargedAt.date"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="discharged-date" className="gap-1">
              Discharge date <RequiredMark />
            </FieldLabel>
            <DateInput id="discharged-date" {...field} max={today} invalid={fieldState.invalid} />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      <Controller
        name="dischargedAt.time"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="discharged-time" className="gap-1">
              Discharge time <RequiredMark />
            </FieldLabel>
            <TimeInput id="discharged-time" {...field} invalid={fieldState.invalid} />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </div>
  );
}
