import { type FieldError as FormFieldError, useFormContext, useWatch } from "react-hook-form";
import { OptionalMark } from "@/components/optional-mark";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import type { VitalParameter } from "@/lib/care-tasks";
import { bmiOf, type VitalsFormKey, type VitalsFormValues } from "@/lib/vitals-form";

const fields: {
  key: Exclude<VitalParameter, "blood_pressure">;
  label: string;
  unit?: string;
  placeholder: string;
  /** The API's limits, as a hint. */
  hint: string;
  core?: boolean;
}[] = [
  { key: "temp", label: "Temperature", unit: "°C", placeholder: "36.8", hint: "25–45", core: true },
  {
    key: "heart_rate",
    label: "Heart rate",
    unit: "bpm",
    placeholder: "72",
    hint: "20–300",
  },
  {
    key: "resp_rate",
    label: "Respiratory rate",
    unit: "/min",
    placeholder: "16",
    hint: "4–80",
  },
  { key: "spo2", label: "SpO₂", unit: "%", placeholder: "98", hint: "0–100" },
  { key: "pain_score", label: "Pain score", unit: "/10", placeholder: "0", hint: "0–10" },
  { key: "height", label: "Height", unit: "cm", placeholder: "170", hint: "20–250" },
  { key: "weight", label: "Weight", unit: "kg", placeholder: "70", hint: "0.3–500" },
];

/**
 * The vital signs inputs, in a two-column grid, inside a form whose values have `vitals` (see
 * `vitalsFormSchema`; wrap the form in react-hook-form's `FormProvider`). Blood pressure is two
 * boxes, systolic over diastolic. BMI is worked out from height and weight as they're typed.
 * `core` marks the two a full set needs (blood pressure and temperature); `only` shows just these,
 * e.g. the vital signs a care task asks for, as the task names them (blood pressure and
 * temperature still the only ones needed). The rest say "(optional)", unless none of the two is
 * asked for: then one reading is still needed.
 */
export function VitalsFields({
  core = true,
  only,
  idPrefix,
}: {
  core?: boolean;
  only?: readonly VitalParameter[];
  idPrefix: string;
}) {
  const { register, control, formState } = useFormContext<{ vitals: VitalsFormValues }>();
  const [height, weight] = useWatch({ control, name: ["vitals.height", "vitals.weight"] });
  const bmi = bmiOf(height ?? "", weight ?? "");
  const errors = formState.errors.vitals as
    Partial<Record<VitalsFormKey, FormFieldError>> | undefined;
  const shown = (key: VitalParameter) => !only || only.includes(key);
  const needed = (coreField?: boolean) => (only ? !!coreField : core && !!coreField);

  const mark = (required: boolean) =>
    required ? (
      <RequiredMark />
    ) : !only || only.includes("blood_pressure") || only.includes("temp") ? (
      <OptionalMark />
    ) : null;

  const box = (key: VitalsFormKey, label: string, placeholder: string, invalid: boolean) => (
    <InputGroupInput
      id={`${idPrefix}-${key}`}
      inputMode={key === "temp" || key === "height" || key === "weight" ? "decimal" : "numeric"}
      autoComplete="off"
      placeholder={placeholder}
      aria-label={label}
      aria-required={key === "systolic" || key === "diastolic" ? needed(true) : undefined}
      aria-invalid={invalid}
      className="text-center"
      {...register(`vitals.${key}`)}
    />
  );

  const pressureError = errors?.systolic ?? errors?.diastolic;

  return (
    <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
      {shown("blood_pressure") && (
        <Field data-invalid={!!pressureError}>
          <FieldLabel htmlFor={`${idPrefix}-systolic`} className="gap-1">
            Blood pressure {mark(needed(true))}
          </FieldLabel>
          <InputGroup className="bg-card">
            {box("systolic", "Systolic (top number)", "120", !!errors?.systolic)}
            <span aria-hidden className="type-body-sm-regular text-fg-caption">
              /
            </span>
            {box("diastolic", "Diastolic (bottom number)", "80", !!errors?.diastolic)}
            <InputGroupAddon align="inline-end">
              <InputGroupText>mmHg</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <FieldError errors={[pressureError]} />
        </Field>
      )}
      {fields
        .filter(({ key }) => shown(key))
        .map(({ key, label, unit, placeholder, hint, core: coreField }) => {
          const id = `${idPrefix}-${key}`;
          const error = errors?.[key];
          const required = needed(coreField);
          return (
            <Field key={key} data-invalid={!!error}>
              <FieldLabel htmlFor={id} className="gap-1">
                {label} {mark(required)}
              </FieldLabel>
              <InputGroup className="bg-card">
                <InputGroupInput
                  id={id}
                  inputMode={
                    key === "temp" || key === "height" || key === "weight" ? "decimal" : "numeric"
                  }
                  autoComplete="off"
                  placeholder={placeholder}
                  title={`Between ${hint}`}
                  aria-required={required}
                  aria-invalid={!!error}
                  {...register(`vitals.${key}`)}
                />
                {unit && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupText>{unit}</InputGroupText>
                  </InputGroupAddon>
                )}
              </InputGroup>
              <FieldError errors={[error]} />
            </Field>
          );
        })}
      {shown("height") && shown("weight") && (
        <p className="type-body-sm-regular text-fg-caption sm:col-span-2">
          BMI: {bmi === null ? "worked out from height and weight" : bmi}
        </p>
      )}
    </div>
  );
}
