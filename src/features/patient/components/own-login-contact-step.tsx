import { zodResolver } from "@hookform/resolvers/zod";
import { EnvelopeSimpleIcon, PhoneIcon } from "@phosphor-icons/react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { CodeGoesHere } from "@/components/code-goes-here";
import {
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { type Dependant, useInviteDependant } from "@/features/patient/api/family";
import { formatWait, useResendCooldown } from "@/hooks/use-resend-cooldown";
import { fieldErrorMessage, getErrorMessage } from "@/lib/api";
import {
  isNigerianMobile,
  NIGERIAN_MOBILE_MESSAGE,
  NIGERIAN_MOBILE_PLACEHOLDER,
  toNigerianE164,
} from "@/lib/phone";
import { useAuthStore } from "@/stores/auth-store";

const kinds = {
  phone: { label: "Phone number", noun: "number", icon: PhoneIcon },
  email: { label: "Email", noun: "email", icon: EnvelopeSimpleIcon },
} as const;
type Kind = keyof typeof kinds;

const same = (typed: string, own: string | null | undefined) =>
  !!own && toNigerianE164(typed).toLowerCase() === toNigerianE164(own).toLowerCase();

/** One contact, the dependant's own: `own` is the guardian's phone and email, refused here. */
const schemaFor = (own: Record<Kind, string | null | undefined>) =>
  z
    .object({
      kind: z.enum(["phone", "email"]),
      phone: z.string().trim(),
      email: z.string().trim(),
    })
    .superRefine((values, context) => {
      const { kind } = values;
      const value = values[kind];
      const valid = kind === "phone" ? isNigerianMobile(value) : z.email().safeParse(value).success;
      const message = !value
        ? `Enter their ${kind === "phone" ? "phone number" : "email address"}`
        : !valid
          ? kind === "phone"
            ? NIGERIAN_MOBILE_MESSAGE
            : "Enter a valid email address"
          : same(value, own[kind])
            ? `Use their own ${kinds[kind].noun}, not yours`
            : null;
      if (message) context.addIssue({ code: "custom", path: [kind], message });
    });
type Values = z.infer<ReturnType<typeof schemaFor>>;

/**
 * Where the dependant's code goes: their own phone or, switched, email. The API takes one of the
 * two, and it becomes what they sign in with. TODO(api): it doesn't ask for the guardian's password.
 */
export function OwnLoginContactStep({
  dependant,
  onBack,
  onSent,
}: {
  dependant: Dependant;
  onBack: () => void;
  /** The invite is on its way; says where to, as the API reports it. */
  onSent: (destination: string) => void;
}) {
  const user = useAuthStore((state) => state.session?.user);
  const invite = useInviteDependant();
  const cooldown = useResendCooldown();
  const waiting = cooldown.secondsLeft > 0;
  const form = useForm<Values>({
    resolver: zodResolver(schemaFor({ phone: user?.phone, email: user?.email })),
    defaultValues: { kind: "phone", phone: "", email: "" },
  });
  const { errors } = form.formState;
  const kind = useWatch({ control: form.control, name: "kind" });
  const { label, noun, icon: ContactIcon } = kinds[kind];

  const submit = (values: Values) =>
    invite.mutate(
      { hin: dependant.hin, [values.kind]: values[values.kind] },
      {
        onSuccess: ({ destination }) => onSent(destination ?? values[values.kind]),
        onError: (error) => {
          const refused = fieldErrorMessage(error, values.kind);
          if (refused) form.setError(values.kind, { message: refused });
          else if (!cooldown.refused(error)) toast.error(getErrorMessage(error));
        },
      },
    );

  return (
    <form onSubmit={form.handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogHeader
        title="Where to send the invite?"
        description={`${dependant.firstName} will use this to sign in. It must be their own ${noun}, not yours.`}
      />
      <FormDialogBody>
        <Field data-invalid={!!errors[kind]}>
          <FieldLabel htmlFor={`own-login-${kind}`} className="gap-1">
            {label} <RequiredMark />
          </FieldLabel>
          <InputGroup className="bg-card">
            <InputGroupInput
              key={kind}
              id={`own-login-${kind}`}
              type={kind === "phone" ? "tel" : "email"}
              autoComplete="off"
              placeholder={kind === "phone" ? NIGERIAN_MOBILE_PLACEHOLDER : "name@example.com"}
              aria-required
              aria-invalid={!!errors[kind]}
              {...form.register(kind)}
            />
            <InputGroupAddon>
              <ContactIcon aria-hidden />
            </InputGroupAddon>
          </InputGroup>
          <FieldError errors={[errors[kind]]} />
          <CodeGoesHere
            onSwitch={() => form.setValue("kind", kind === "phone" ? "email" : "phone")}
            switchLabel={kind === "phone" ? "Use email instead" : "Use phone number instead"}
          >
            {kind === "phone"
              ? "We’ll text their code to this number. They can add an email later."
              : "We’ll email their code to this address. They can add a phone number later."}
          </CodeGoesHere>
        </Field>
      </FormDialogBody>
      <FormDialogFooter onBack={onBack}>
        <Button
          type="submit"
          loading={invite.isPending}
          disabled={waiting}
          className="h-11 px-5 type-heading-sm"
        >
          {waiting ? `Send again in ${formatWait(cooldown.secondsLeft)}` : "Send invite"}
        </Button>
      </FormDialogFooter>
    </form>
  );
}
