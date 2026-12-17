import { zodResolver } from "@hookform/resolvers/zod";
import { EnvelopeSimpleIcon, LockIcon, PhoneIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormDialog, FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { PasswordGroupInput } from "@/components/password-group-input";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  type ContactKind,
  useSendContactCode,
  useVerifyContactCode,
} from "@/features/patient/api/account";
import { ContactVerifyStep } from "@/features/patient/components/contact-verify-step";
import { WideDialogFooter } from "@/features/patient/components/wide-dialog-footer";
import { type ContactChangeValues, contactChangeSchemas } from "@/features/patient/lib/settings";
import { fieldErrorMessage, getErrorMessage } from "@/lib/api";
import { NIGERIAN_MOBILE_PLACEHOLDER } from "@/lib/phone";

const words = {
  phone: { noun: "phone number", label: "Phone number", sent: "texted" },
  email: { noun: "email", label: "Email address", sent: "emailed" },
} as const satisfies Record<ContactKind, { noun: string; label: string; sent: string }>;

/**
 * Change, add or verify the sign-in phone or email (16 Dec handoff): the new one and the
 * account's password, then the code sent to it (`/api/auth/<kind>/send-otp`, `…/verify-otp`).
 * `current` is what the account has now; `verified` false (a phone carried over from old data)
 * starts on it, so sending it unchanged proves it.
 */
export function ChangeContactDialog({
  kind,
  current,
  verified,
  onClose,
}: {
  kind: ContactKind;
  current: string;
  verified: boolean | undefined;
  onClose: () => void;
}) {
  const [verifying, setVerifying] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const send = useSendContactCode(kind);
  const verify = useVerifyContactCode(kind);
  const form = useForm<ContactChangeValues>({
    resolver: zodResolver(contactChangeSchemas[kind]),
    defaultValues: { value: verified === false ? current : "", password: "" },
  });
  const { errors } = form.formState;
  const { noun, label, sent } = words[kind];
  const verifyOnly = verified === false;
  const title = verifyOnly ? `Verify your ${noun}` : current ? `Change ${noun}` : `Add ${noun}`;

  const submit = ({ value, password }: ContactChangeValues) =>
    send.mutate(
      { value, password },
      {
        onSuccess: () => setVerifying(value),
        onError: (error) => {
          const passwordError = fieldErrorMessage(error, "password");
          const valueError = fieldErrorMessage(error, kind === "phone" ? "new_phone" : "new_email");
          if (passwordError) form.setError("password", { message: passwordError });
          else if (valueError) form.setError("value", { message: valueError });
          else toast.error(getErrorMessage(error));
        },
      },
    );

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      {verifying ? (
        <ContactVerifyStep
          sentTo={verifying}
          pending={verify.isPending}
          error={codeError}
          onBack={() => setVerifying(null)}
          onResend={() =>
            send.mutateAsync({ value: verifying, password: form.getValues("password") })
          }
          onVerify={(code) => {
            setCodeError(null);
            verify.mutate(
              { code, value: verifying },
              {
                onSuccess: () => {
                  toast.success(`Your ${noun} is verified.`);
                  onClose();
                },
                onError: (error) => setCodeError(getErrorMessage(error)),
              },
            );
          }}
        />
      ) : (
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={form.handleSubmit(submit)}
        >
          <FormDialogHeader
            title={title}
            description={`We’ll send a code to it. It becomes the ${noun} you log in with.`}
          />
          <FormDialogBody>
            <Field data-invalid={!!errors.value}>
              <FieldLabel htmlFor="contact-value" className="gap-1">
                {verifyOnly || !current ? label : `New ${noun}`} <RequiredMark />
              </FieldLabel>
              <InputGroup className="bg-card">
                <InputGroupAddon>
                  {kind === "phone" ? (
                    <PhoneIcon aria-hidden />
                  ) : (
                    <EnvelopeSimpleIcon aria-hidden />
                  )}
                </InputGroupAddon>
                <InputGroupInput
                  id="contact-value"
                  type={kind === "phone" ? "tel" : "email"}
                  autoComplete={kind === "phone" ? "tel" : "email"}
                  placeholder={kind === "phone" ? NIGERIAN_MOBILE_PLACEHOLDER : "you@email.com"}
                  aria-invalid={!!errors.value}
                  {...form.register("value")}
                />
              </InputGroup>
              <FieldError errors={[errors.value]} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="contact-password" className="gap-1">
                Your password <RequiredMark />
              </FieldLabel>
              <InputGroup className="bg-card">
                <InputGroupAddon>
                  <LockIcon aria-hidden />
                </InputGroupAddon>
                <PasswordGroupInput
                  id="contact-password"
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  {...form.register("password")}
                />
              </InputGroup>
              <FieldError errors={[errors.password]} />
            </Field>
            <p className="type-caption text-fg-caption">The code is {sent} and lasts 10 minutes.</p>
          </FormDialogBody>
          <WideDialogFooter>
            <Button type="submit" loading={send.isPending} className="type-heading-sm">
              Send code
            </Button>
          </WideDialogFooter>
        </form>
      )}
    </FormDialog>
  );
}
