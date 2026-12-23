import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { DateInput } from "@/components/date-input";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { AuthHeader } from "@/features/auth/components/auth-header";
import { NewPasswordFields } from "@/features/auth/components/new-password-fields";
import { StepProgress } from "@/features/auth/components/step-progress";
import { createLoginSchema, type CreateLoginValues } from "@/features/auth/lib/schemas";
import { fullTeenFlow } from "@/lib/own-login";

/**
 * "Create your login": the password only they know. Their date of birth is asked for once the API
 * can check it (see `fullTeenFlow`).
 */
export function CreateLoginForm({
  step,
  totalSteps,
  onSubmit,
}: {
  step: number;
  totalSteps: number;
  onSubmit: (values: CreateLoginValues) => Promise<void>;
}) {
  const [today] = useState(() => new Date());
  const asksDob = fullTeenFlow();
  const form = useForm<CreateLoginValues>({
    resolver: zodResolver(createLoginSchema(asksDob)),
    defaultValues: { dob: "", password: "", confirmPassword: "" },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <div className="flex flex-col gap-10">
      <StepProgress step={step} total={totalSteps} />
      <AuthHeader
        title="Create your login"
        description="Only you should know this password. Your guardian won’t see it."
      />
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          {asksDob && (
            <Controller
              name="dob"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="dob" className="gap-1">
                    Date of Birth <RequiredMark />
                  </FieldLabel>
                  <DateInput
                    ref={field.ref}
                    id="dob"
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    max={today}
                    invalid={fieldState.invalid}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          )}
          <NewPasswordFields
            password={form.register("password")}
            confirmPassword={form.register("confirmPassword")}
            errors={errors}
          />
          <Button type="submit" loading={isSubmitting} className="mt-3 h-12 w-full">
            Create Account
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
}
