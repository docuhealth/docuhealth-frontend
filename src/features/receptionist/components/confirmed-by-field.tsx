import { type Control, Controller, useWatch } from "react-hook-form";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { confirmedByLabels } from "@/features/receptionist/api/schemas";
import {
  CONFIRMED_BY_OTHER_MAX,
  type LinkGuardianInput,
  type LinkGuardianValues,
} from "@/features/receptionist/lib/schemas";

/** What the front desk saw that shows the adult is the child's guardian; "Other" asks what. */
export function ConfirmedByField({
  control,
}: {
  control: Control<LinkGuardianInput, unknown, LinkGuardianValues>;
}) {
  const confirmedBy = useWatch({ control, name: "confirmedBy" });
  return (
    <>
      <Controller
        name="confirmedBy"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="guardianConfirmedBy" className="gap-1">
              How did you confirm it? <RequiredMark />
            </FieldLabel>
            <Select
              name={field.name}
              items={confirmedByLabels}
              value={field.value || null}
              onValueChange={(value) => field.onChange(value ?? "")}
            >
              <SelectTrigger
                id="guardianConfirmedBy"
                aria-required
                aria-invalid={fieldState.invalid}
                onBlur={field.onBlur}
                className="w-full bg-card"
              >
                <SelectValue placeholder="Select what you were shown" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(confirmedByLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      {confirmedBy === "other" && (
        <Controller
          name="confirmedByOther"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="guardianConfirmedByOther" className="gap-1">
                What confirmed it? <RequiredMark />
              </FieldLabel>
              <Input
                {...field}
                id="guardianConfirmedByOther"
                placeholder="e.g. Letter from their school"
                maxLength={CONFIRMED_BY_OTHER_MAX}
                aria-required
                aria-invalid={fieldState.invalid}
                className="bg-card"
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
      )}
    </>
  );
}
