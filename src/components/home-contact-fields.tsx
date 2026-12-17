import type { FieldError as FormFieldError, UseFormRegisterReturn } from "react-hook-form";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { HomeContactField } from "@/lib/home-contact";

const labels: Record<HomeContactField, { label: string; placeholder: string; type?: string }> = {
  street: { label: "Street address", placeholder: "12 Allen Avenue" },
  city: { label: "City or town", placeholder: "Ikeja" },
  state: { label: "State", placeholder: "Lagos" },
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
  idPrefix = "",
}: {
  fields: Record<HomeContactField, { input: UseFormRegisterReturn; error?: FormFieldError }>;
  idPrefix?: string;
}) {
  const field = (name: HomeContactField) => {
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
        {field("state")}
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
