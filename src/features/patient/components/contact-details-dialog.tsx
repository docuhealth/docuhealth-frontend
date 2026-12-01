import { zodResolver } from "@hookform/resolvers/zod";
import { EnvelopeSimpleIcon, PhoneIcon } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormDialog, FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  useSendEmailCode,
  useUpdatePhone,
  useVerifyEmailCode,
} from "@/features/patient/api/account";
import { ContactVerifyStep } from "@/features/patient/components/contact-verify-step";
import { WideDialogFooter } from "@/features/patient/components/wide-dialog-footer";
import { type ContactValues, contactSchema } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";

/**
 * "Contact details": a new email gets a code to check it's theirs (`POST /api/auth/email/send-otp`,
 * then `PATCH …/verify-otp`); a new phone is saved straight away (`PATCH /api/patients/profile`).
 * TODO(api): the API doesn't check a new phone number with a code.
 */
export function ContactDetailsDialog({
  initial,
  onClose,
}: {
  initial: ContactValues;
  onClose: () => void;
}) {
  const [verifying, setVerifying] = useState<ContactValues | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const sendCode = useSendEmailCode();
  const verify = useVerifyEmailCode();
  const updatePhone = useUpdatePhone();
  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: initial,
  });
  const { errors } = form.formState;
  // A new email needs a code first; a new phone alone is just saved.
  const newEmail = useWatch({ control: form.control, name: "email" }) !== initial.email;

  const savePhone = async (phone: string) => {
    if (phone === initial.phone) return true;
    try {
      await updatePhone.mutateAsync(phone);
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    }
  };

  const submit = async (values: ContactValues) => {
    if (values.email === initial.email) {
      if (values.phone === initial.phone) return onClose();
      if (await savePhone(values.phone)) {
        toast.success("Your phone number is updated.");
        onClose();
      }
      return;
    }
    sendCode.mutate(values.email, {
      onSuccess: () => setVerifying(values),
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  };

  const field = (
    name: keyof ContactValues,
    label: string,
    icon: ReactNode,
    type: string,
    autoComplete: string,
  ) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={`contact-${name}`} className="gap-1">
        {label} <RequiredMark />
      </FieldLabel>
      <InputGroup className="bg-card">
        <InputGroupAddon>{icon}</InputGroupAddon>
        <InputGroupInput
          id={`contact-${name}`}
          type={type}
          autoComplete={autoComplete}
          aria-invalid={!!errors[name]}
          {...form.register(name)}
        />
      </InputGroup>
      <FieldError errors={[errors[name]]} />
    </Field>
  );

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      {verifying ? (
        <ContactVerifyStep
          sentTo={verifying.email}
          pending={verify.isPending || updatePhone.isPending}
          error={codeError}
          onBack={() => setVerifying(null)}
          onResend={() => sendCode.mutateAsync(verifying.email)}
          onVerify={(code) => {
            setCodeError(null);
            verify.mutate(
              { code, email: verifying.email },
              {
                onSuccess: () =>
                  void savePhone(verifying.phone).then((saved) => {
                    if (!saved) return;
                    toast.success("Your contact details are updated.");
                    onClose();
                  }),
                onError: (error) => setCodeError(getErrorMessage(error)),
              },
            );
          }}
        />
      ) : (
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={form.handleSubmit((values) => void submit(values))}
        >
          <FormDialogHeader title="Contact details" description="Update how we reach you." />
          <FormDialogBody>
            {field("email", "Email address", <EnvelopeSimpleIcon aria-hidden />, "email", "email")}
            {field("phone", "Phone Number", <PhoneIcon aria-hidden />, "tel", "tel")}
          </FormDialogBody>
          <WideDialogFooter>
            <Button
              type="submit"
              loading={sendCode.isPending || updatePhone.isPending}
              className="type-heading-sm"
            >
              {newEmail ? "Send code" : "Save changes"}
            </Button>
          </WideDialogFooter>
        </form>
      )}
    </FormDialog>
  );
}
