import type { ReactNode } from "react";
import type { FieldError as FormFieldError, UseFormRegisterReturn } from "react-hook-form";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { HomeContactField } from "@/lib/home-contact";

/** The state is a `StateField`, which needs the form's control. */
type TextField = Exclude<HomeContactField, "state">;

const labels: Record<TextField, { label: string; placeholder: string; type?: string }> = {
  street: { label: "Street address", placeholder: "12 Allen Avenue" },
  city: { label: "City or town", placeholder: "Ikeja" },
  country: { label: "Country", placeholder: "Nigeria" },
  emergencyName: { label: "Emergency contact’s name", placeholder: "Full name" },
  emergencyPhone: { label: "Emergency contact’s phone", placeholder: "0803 123 4567", type: "tel" },
};

/**
 * The address and emergency contact fields (`lib/home-contact.ts`), each from its form's
 * `register` and error, so a sign-up, the front desk and settings share them. `idPrefix` keeps
 * the ids apart when a page has two forms.
 */
export function HomeContactFields({
  fields,
  state,
  idPrefix = "",
}: {
  fields: Record<TextField, { input: UseFormRegisterReturn; error?: FormFieldError }>;
  /** The form's `StateField`: a list in Nigeria, typed elsewhere. */
  state: ReactNode;
  idPrefix?: string;
}) {
  const field = (name: TextField) => {
    const { input, error } = fields[name];
    const id = `${idPrefix}${name}`;
    return (
      <Field key={name} data-invalid={!!error}>
        <FieldLabel htmlFor={id} className="gap-1">
          {labels[name].label} <RequiredMark />
        </FieldLabel>
        <Input
          id={id}
          type={labels[name].type ?? "text"}
          placeholder={labels[name].placeholder}
          aria-required
          aria-invalid={!!error}
          className="bg-card"
          {...input}
        />
        <FieldError errors={[error]} />
      </Field>
    );
  };

  return (
    <>
      {field("street")}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {field("city")}
        {state}
      </div>
      {field("country")}
      <p className="type-body-sm-medium text-fg-heading">In an emergency</p>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {field("emergencyName")}
        {field("emergencyPhone")}
      </div>
    </>
  );
}
