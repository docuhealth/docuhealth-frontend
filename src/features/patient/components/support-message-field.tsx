import type { UseFormRegisterReturn } from "react-hook-form";
import { OptionalMark } from "@/components/optional-mark";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { MESSAGE_MAX } from "@/features/patient/lib/support";

/** A report's message box with its "0/150" counter (`max`); `required` or "(optional)". */
export function SupportMessageField({
  label,
  placeholder,
  required,
  max = MESSAGE_MAX,
  length,
  error,
  registration,
}: {
  label: string;
  placeholder: string;
  required: boolean;
  max?: number;
  length: number;
  error?: { message?: string };
  registration: UseFormRegisterReturn;
}) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="reportMessage" className="gap-1">
        {label} {required ? <RequiredMark /> : <OptionalMark />}
      </FieldLabel>
      <div className="relative">
        <Textarea
          id="reportMessage"
          placeholder={placeholder}
          maxLength={max}
          aria-invalid={!!error}
          aria-describedby="reportMessageCount"
          className="min-h-28 bg-card pb-8"
          {...registration}
        />
        <span
          id="reportMessageCount"
          className="pointer-events-none absolute right-3 bottom-2 type-caption text-fg-caption"
        >
          {length}/{max}
        </span>
      </div>
      <FieldError errors={[error]} />
    </Field>
  );
}
