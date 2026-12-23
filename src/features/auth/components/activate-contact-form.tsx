import { zodResolver } from "@hookform/resolvers/zod";
import { CaretRightIcon, EnvelopeSimpleIcon, PhoneIcon } from "@phosphor-icons/react";
import { useForm, useWatch } from "react-hook-form";
import { CodeGoesHere } from "@/components/code-goes-here";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { AuthHeader, LoginPrompt } from "@/features/auth/components/auth-header";
import { signupContactSchema, type SignupContactValues } from "@/features/auth/lib/schemas";
import { NIGERIAN_MOBILE_PLACEHOLDER } from "@/lib/phone";

/** Which phone or email the guardian's invite went to; nothing is sent from here. */
export function ActivateContactForm({
  defaultValues,
  onContinue,
}: {
  defaultValues?: SignupContactValues;
  onContinue: (contact: SignupContactValues) => void;
}) {
  const form = useForm<SignupContactValues>({
    resolver: zodResolver(signupContactSchema),
    defaultValues: defaultValues ?? { method: "phone", phone: "", email: "" },
  });
  const { errors } = form.formState;
  const method = useWatch({ control: form.control, name: "method" });
  const phone = method === "phone";

  return (
    <div className="flex flex-col gap-8">
      <AuthHeader
        title="Activate your account"
        description="Did your parent or guardian set up a login for you? Enter the phone number or email your code was sent to."
      />
      <form onSubmit={form.handleSubmit(onContinue)} noValidate>
        <FieldGroup>
          <Field data-invalid={!!errors[method]}>
            <FieldLabel htmlFor={method} className="gap-1">
              {phone ? "Phone number" : "Email"} <RequiredMark />
            </FieldLabel>
            <InputGroup className="bg-card">
              <InputGroupInput
                key={method}
                id={method}
                type={phone ? "tel" : "email"}
                autoComplete={phone ? "tel-national" : "email"}
                placeholder={phone ? NIGERIAN_MOBILE_PLACEHOLDER : "you@email.com"}
                aria-required
                aria-invalid={!!errors[method]}
                {...form.register(method)}
              />
              <InputGroupAddon>{phone ? <PhoneIcon /> : <EnvelopeSimpleIcon />}</InputGroupAddon>
            </InputGroup>
            <FieldError errors={[errors[method]]} />
            <CodeGoesHere
              onSwitch={() => form.setValue("method", phone ? "email" : "phone")}
              switchLabel={phone ? "Use email instead" : "Use phone number instead"}
            >
              {phone ? "Was your code emailed?" : "Was your code texted?"}
            </CodeGoesHere>
          </Field>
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
