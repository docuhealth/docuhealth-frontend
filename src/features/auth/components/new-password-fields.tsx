import { LockIcon } from "@phosphor-icons/react";
import type { FieldError as FormFieldError, UseFormRegisterReturn } from "react-hook-form";
import { PasswordGroupInput } from "@/components/password-group-input";
import { RequiredMark } from "@/components/required-mark";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";

/** A new password and the same again, each from its form's `register`. */
export function NewPasswordFields({
  password,
  confirmPassword,
  errors,
}: {
  password: UseFormRegisterReturn;
  confirmPassword: UseFormRegisterReturn;
  errors: { password?: FormFieldError; confirmPassword?: FormFieldError };
}) {
  const fields = [
    { id: "password", label: "Password", input: password, error: errors.password },
    {
      id: "confirmPassword",
      label: "Confirm Password",
      input: confirmPassword,
      error: errors.confirmPassword,
    },
  ];
  return fields.map(({ id, label, input, error }) => (
    <Field key={id} data-invalid={!!error}>
      <FieldLabel htmlFor={id} className="gap-1">
        {label} <RequiredMark />
      </FieldLabel>
      <InputGroup className="bg-card">
        <PasswordGroupInput
          id={id}
          autoComplete="new-password"
          placeholder="Enter password"
          aria-required
          aria-invalid={!!error}
          {...input}
        />
        <InputGroupAddon>
          <LockIcon />
        </InputGroupAddon>
      </InputGroup>
      <FieldError errors={[error]} />
    </Field>
  ));
}
