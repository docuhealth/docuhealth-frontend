import { CaretRightIcon } from "@phosphor-icons/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { HomeContactFields } from "@/components/home-contact-fields";
import { StateField } from "@/components/state-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { AuthHeader, LoginPrompt } from "@/features/auth/components/auth-header";
import { StepProgress } from "@/features/auth/components/step-progress";
import { devPrefill } from "@/features/auth/lib/dev-prefill";
import { emptyHomeContact, type HomeContactValues, homeContactSchema } from "@/lib/home-contact";

/** A sign-up step: where the patient lives and who to call in an emergency (both required). */
export function HomeContactForm({
  step,
  totalSteps,
  defaultValues,
  onContinue,
}: {
  step: number;
  totalSteps: number;
  /** Answers from an earlier visit to this step. */
  defaultValues?: HomeContactValues;
  onContinue: (values: HomeContactValues) => void;
}) {
  const form = useForm<HomeContactValues>({
    resolver: zodResolver(homeContactSchema),
    defaultValues: defaultValues ?? devPrefill?.homeContact ?? emptyHomeContact,
  });
  const { errors } = form.formState;
  const country = useWatch({ control: form.control, name: "country" });
  const field = (name: keyof HomeContactValues) => ({
    input: form.register(name),
    error: errors[name],
  });

  return (
    <div className="flex flex-col gap-10">
      <StepProgress step={step} total={totalSteps} />
      <AuthHeader
        title="Address & emergency contact"
        description="Where you live, and who we can call if you can’t speak for yourself."
      />
      <form onSubmit={form.handleSubmit(onContinue)} noValidate>
        <FieldGroup>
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
          <Button type="submit" className="mt-3 h-12 w-full">
            Continue
            <CaretRightIcon data-icon="inline-end" />
          </Button>
          <LoginPrompt to="/login" />
        </FieldGroup>
      </form>
    </div>
  );
}
