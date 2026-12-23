import { zodResolver } from "@hookform/resolvers/zod";
import { IdentificationCardIcon } from "@phosphor-icons/react";
import { useForm, useWatch } from "react-hook-form";
import { HomeContactFields } from "@/components/home-contact-fields";
import { NinHint } from "@/components/nin-hint";
import { RequiredMark } from "@/components/required-mark";
import { StateField } from "@/components/state-field";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { AuthHeader } from "@/features/auth/components/auth-header";
import { NewPasswordFields } from "@/features/auth/components/new-password-fields";
import { StepProgress } from "@/features/auth/components/step-progress";
import { devPrefill } from "@/features/auth/lib/dev-prefill";
import {
  type ClaimDetailsInput,
  type ClaimDetailsValues,
  claimDetailsSchema,
} from "@/features/auth/lib/schemas";
import { emptyHomeContact, type HomeContactField } from "@/lib/home-contact";

/** "Check your sign-in": what someone turning 18 adds to make the account their own. */
export function ClaimDetailsForm({
  step,
  totalSteps,
  onSubmit,
}: {
  step: number;
  totalSteps: number;
  onSubmit: (values: ClaimDetailsValues) => Promise<void>;
}) {
  const form = useForm<ClaimDetailsInput, unknown, ClaimDetailsValues>({
    resolver: zodResolver(claimDetailsSchema),
    defaultValues: {
      ...(devPrefill?.homeContact ?? emptyHomeContact),
      ...(devPrefill?.accountDetails ?? { nin: "", password: "", confirmPassword: "" }),
    },
  });
  const { errors, isSubmitting } = form.formState;
  const country = useWatch({ control: form.control, name: "country" });
  const field = (name: HomeContactField) => ({ input: form.register(name), error: errors[name] });

  return (
    <div className="flex flex-col gap-10">
      <StepProgress step={step} total={totalSteps} />
      <AuthHeader
        title="Check your sign-in"
        description="Make sure only you can get into your account."
      />
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <Field data-invalid={!!errors.nin}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="nin" className="gap-1">
                NIN <RequiredMark />
              </FieldLabel>
              <NinHint />
            </div>
            <InputGroup className="bg-card">
              <InputGroupInput
                id="nin"
                inputMode="numeric"
                autoComplete="off"
                placeholder="000-000-0000"
                aria-required
                aria-invalid={!!errors.nin}
                {...form.register("nin")}
              />
              <InputGroupAddon>
                <IdentificationCardIcon />
              </InputGroupAddon>
            </InputGroup>
            <FieldError errors={[errors.nin]} />
          </Field>
          <HomeContactFields
            fields={{
              street: field("street"),
              city: field("city"),
              country: field("country"),
              emergencyName: field("emergencyName"),
              emergencyPhone: field("emergencyPhone"),
            }}
            state={<StateField control={form.control} name="state" country={country} id="state" />}
          />
          <NewPasswordFields
            password={form.register("password")}
            confirmPassword={form.register("confirmPassword")}
            errors={errors}
          />
          <Button type="submit" loading={isSubmitting} className="mt-3 h-12 w-full">
            Claim account
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
}
