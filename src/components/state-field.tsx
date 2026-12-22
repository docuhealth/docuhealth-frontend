import { useEffect } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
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
import { DEFAULT_COUNTRY, isNigeria, nigerianState, stateItems } from "@/lib/locations";

/**
 * An address's state. In Nigeria it's picked from the 36 states and FCT, the only names the API
 * takes (PR 294); for any other country it's typed. An older spelling the form starts with (a
 * draft, a saved address) becomes the API's, and one that isn't a state is cleared.
 */
export function StateField<TValues extends FieldValues, TContext, TOutput>({
  control,
  name,
  country = DEFAULT_COUNTRY,
  id,
  onPick,
}: {
  control: Control<TValues, TContext, TOutput>;
  name: FieldPath<TValues>;
  /** The form's country, when it has one to choose. */
  country?: string;
  id: string;
  /** Someone chose another state, e.g. to clear the LGA under it. */
  onPick?: () => void;
}) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id} className="gap-1">
            State <RequiredMark />
          </FieldLabel>
          {isNigeria(country) ? (
            <NigerianStateSelect
              id={id}
              name={field.name}
              value={field.value ?? ""}
              invalid={fieldState.invalid}
              onBlur={field.onBlur}
              onChange={field.onChange}
              onPick={onPick}
            />
          ) : (
            <Input
              id={id}
              placeholder="State, region or county"
              aria-required
              aria-invalid={fieldState.invalid}
              className="bg-card"
              {...field}
              value={field.value ?? ""}
            />
          )}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}

function NigerianStateSelect({
  id,
  name,
  value,
  invalid,
  onBlur,
  onChange,
  onPick,
}: {
  id: string;
  name: string;
  value: string;
  invalid: boolean;
  onBlur: () => void;
  onChange: (state: string) => void;
  onPick?: () => void;
}) {
  const official = nigerianState(value) ?? "";
  useEffect(() => {
    if (value !== official) onChange(official);
  }, [value, official, onChange]);

  return (
    <Select
      name={name}
      items={stateItems}
      value={official || null}
      onValueChange={(next) => {
        onChange(next ?? "");
        onPick?.();
      }}
      required
    >
      <SelectTrigger
        id={id}
        aria-required
        aria-invalid={invalid}
        onBlur={onBlur}
        className="w-full bg-card"
      >
        <SelectValue placeholder="Select state" />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(stateItems).map(([state, label]) => (
          <SelectItem key={state} value={state}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
