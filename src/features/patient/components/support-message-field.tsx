import type { UseFormRegisterReturn } from "react-hook-form";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { MESSAGE_MAX } from "@/features/patient/lib/support";

/** A report's message box with its "0/150" counter; `required` or "(optional)". */
export function SupportMessageField({
  label,
  placeholder,
  required,
  length,
  error,
  registration,
}: {
  label: string;
  placeholder: string;
  required: boolean;
  length: number;
  error?: { message?: string };
  registration: UseFormRegisterReturn;
}) {
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="reportMessage" className="gap-1">
        {label}{" "}
        {required ? (
          <RequiredMark />
        ) : (
          <span className="font-normal text-fg-caption">(optional)</span>
        )}
      </FieldLabel>
      <div className="relative">
        <Textarea
          id="reportMessage"
          placeholder={placeholder}
          maxLength={MESSAGE_MAX}
          aria-invalid={!!error}
          aria-describedby="reportMessageCount"
          className="min-h-28 bg-card pb-8"
          {...registration}
        />
        <span
          id="reportMessageCount"
          className="pointer-events-none absolute right-3 bottom-2 type-caption text-fg-caption"
        >
          {length}/{MESSAGE_MAX}
        </span>
      </div>
      <FieldError errors={[error]} />
    </Field>
  );
}
