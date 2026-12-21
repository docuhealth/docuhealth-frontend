import { type FormEvent, useState } from "react";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { DateInput } from "@/components/date-input";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FormField } from "@/features/clinical/lib/form-fields";

/**
 * A small form for one record: a part of a care plan, an allergy, a condition, a blood group or a
 * genotype. `values` fills it in when changing; Save hands the
 * boxes, trimmed, to `onSave`, which closes it when the change is saved.
 */
export function FieldsDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  values,
  saveLabel = "Save",
  pending,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  fields: FormField[];
  values?: Partial<Record<string, unknown>>;
  saveLabel?: string;
  pending: boolean;
  onSave: (values: Record<string, string>) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <FieldsForm
          title={title}
          description={description}
          fields={fields}
          values={values}
          saveLabel={saveLabel}
          pending={pending}
          onSave={onSave}
        />
      )}
    </FormDialog>
  );
}

function FieldsForm({
  title,
  description,
  fields,
  values,
  saveLabel,
  pending,
  onSave,
}: {
  title: string;
  description: string;
  fields: FormField[];
  values?: Partial<Record<string, unknown>>;
  saveLabel: string;
  pending: boolean;
  onSave: (values: Record<string, string>) => void;
}) {
  const [form, setForm] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      fields.map(({ name }) => {
        const value = values?.[name];
        return [name, typeof value === "string" ? value : ""];
      }),
    ),
  );
  const [submitted, setSubmitted] = useState(false);
  const [today] = useState(() => new Date());
  const missing = (field: FormField) => !!field.required && !form[field.name]?.trim();
  const set = (name: string, value: string) =>
    setForm((current) => ({ ...current, [name]: value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (fields.some(missing)) return;
    onSave(Object.fromEntries(Object.entries(form).map(([name, value]) => [name, value.trim()])));
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogHeader title={title} description={description} />
      <FormDialogBody>
        {fields.map((field) => {
          const id = `care-plan-field-${field.name}`;
          const invalid = submitted && missing(field);
          return (
            <Field key={field.name} data-invalid={invalid}>
              <FieldLabel htmlFor={id} className="gap-1">
                {field.label} {field.required && <RequiredMark />}
              </FieldLabel>
              {field.kind === "select" && field.options ? (
                <Select
                  items={field.options}
                  value={form[field.name] || null}
                  onValueChange={(value) => set(field.name, value ?? "")}
                >
                  <SelectTrigger id={id} aria-invalid={invalid} className="w-full bg-card">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(field.options).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : field.kind === "date" ? (
                <DateInput
                  id={id}
                  value={form[field.name] ?? ""}
                  max={today}
                  invalid={invalid}
                  onChange={(value) => set(field.name, value)}
                />
              ) : field.kind === "textarea" ? (
                <Textarea
                  id={id}
                  placeholder={field.placeholder}
                  aria-required={field.required}
                  aria-invalid={invalid}
                  className="min-h-20 bg-card"
                  value={form[field.name]}
                  onChange={(event) => set(field.name, event.target.value)}
                />
              ) : (
                <Input
                  id={id}
                  placeholder={field.placeholder}
                  aria-required={field.required}
                  aria-invalid={invalid}
                  className="h-11 bg-card"
                  value={form[field.name]}
                  onChange={(event) => set(field.name, event.target.value)}
                />
              )}
              {invalid && <FieldError>Enter the {field.label.toLowerCase()}.</FieldError>}
            </Field>
          );
        })}
      </FormDialogBody>
      <FormDialogFooter>
        <Button type="submit" loading={pending} className="h-11 px-5 type-heading-sm">
          {saveLabel}
        </Button>
      </FormDialogFooter>
    </form>
  );
}
