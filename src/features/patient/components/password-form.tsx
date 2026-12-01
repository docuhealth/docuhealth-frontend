import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircleIcon, CircleIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useForm, useWatch } from "react-hook-form";
import {
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { PasswordGroupInput } from "@/components/password-group-input";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { WideDialogFooter } from "@/features/patient/components/wide-dialog-footer";
import {
  type PasswordValues,
  passwordChecks,
  passwordSchema,
} from "@/features/patient/lib/settings";
import { cn } from "@/lib/utils";

const fields = [
  {
    name: "currentPassword",
    label: "Current password",
    autoComplete: "current-password",
    placeholder: "Enter current password",
  },
  {
    name: "newPassword",
    label: "New password",
    autoComplete: "new-password",
    placeholder: "Enter password",
  },
  {
    name: "confirmPassword",
    label: "Confirm password",
    autoComplete: "new-password",
    placeholder: "Re-enter password",
  },
] as const;

/**
 * The current password, then the new one twice with a checklist that ticks as it's typed, inside
 * a `FormDialog`: for Change password, and the last step of securing the account (`onBack`).
 */
export function PasswordForm({
  title,
  description,
  submitLabel,
  pending,
  onBack,
  onSubmit,
}: {
  title: string;
  description: string;
  submitLabel: string;
  pending: boolean;
  onBack?: () => void;
  onSubmit: (values: PasswordValues) => void;
}) {
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const { errors } = form.formState;
  const [newPassword, confirmPassword] = useWatch({
    control: form.control,
    name: ["newPassword", "confirmPassword"],
  });
  const submit = (
    <Button type="submit" loading={pending} className="h-11 px-5 type-heading-sm">
      {submitLabel}
    </Button>
  );

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <FormDialogHeader title={title} description={description} />
      <FormDialogBody>
        {fields.map(({ name, label, autoComplete, placeholder }) => (
          <Field key={name} data-invalid={!!errors[name]}>
            <FieldLabel htmlFor={name} className="gap-1">
              {label} <RequiredMark />
            </FieldLabel>
            <InputGroup className="bg-card">
              <InputGroupAddon>
                <LockSimpleIcon aria-hidden />
              </InputGroupAddon>
              <PasswordGroupInput
                id={name}
                autoComplete={autoComplete}
                placeholder={placeholder}
                aria-invalid={!!errors[name]}
                {...form.register(name)}
              />
            </InputGroup>
            <FieldError errors={[errors[name]]} />
          </Field>
        ))}
        <ul aria-label="Password rules" className="flex flex-col gap-1.5">
          {passwordChecks({ newPassword, confirmPassword }).map((check) => (
            <li
              key={check.label}
              className={cn(
                "flex items-center gap-2 type-caption",
                check.met ? "text-success-700" : "text-fg-caption",
              )}
            >
              {check.met ? (
                <CheckCircleIcon aria-hidden className="size-4" />
              ) : (
                <CircleIcon aria-hidden className="size-4" />
              )}
              {check.label}
              <span className="sr-only">{check.met ? "(done)" : "(not yet)"}</span>
            </li>
          ))}
        </ul>
      </FormDialogBody>
      {onBack ? (
        <FormDialogFooter onBack={onBack}>{submit}</FormDialogFooter>
      ) : (
        <WideDialogFooter>{submit}</WideDialogFooter>
      )}
    </form>
  );
}
