import type { FieldError as FormFieldError } from "react-hook-form";
import { FileDropzone } from "@/components/file-dropzone";
import { OptionalMark } from "@/components/optional-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";

/** A report's files: a dropzone with what's wrong with each one under it. */
export function SupportFilesField({
  label,
  accept,
  hint,
  files,
  onChange,
  error,
}: {
  label: string;
  accept: string;
  hint: string;
  files: File[];
  onChange: (files: File[]) => void;
  /** The form's error: one for the whole field, or one per file. */
  error?: FormFieldError;
}) {
  const perFile = Array.isArray(error)
    ? (error as (FormFieldError | undefined)[]).map((each) => each?.message)
    : undefined;
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="reportFiles" className="gap-1">
        {label} <OptionalMark />
      </FieldLabel>
      <FileDropzone
        id="reportFiles"
        layout="thumbnails"
        files={files}
        onFilesChange={onChange}
        accept={accept}
        hint={hint}
        invalid={!!error}
        fileErrors={perFile}
      />
      {!perFile && <FieldError errors={[error]} />}
    </Field>
  );
}
