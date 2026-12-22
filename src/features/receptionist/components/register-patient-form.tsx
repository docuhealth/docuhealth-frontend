import {
  CaretRightIcon,
  EnvelopeSimpleIcon,
  UserCircleCheckIcon,
  IdentificationCardIcon,
  LockIcon,
  PhoneIcon,
} from "@phosphor-icons/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { CodeGoesHere } from "@/components/code-goes-here";
import { DateInput } from "@/components/date-input";
import {
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { NinHint } from "@/components/nin-hint";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordGroupInput } from "@/components/password-group-input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useRegisterGuardian,
  useRegisterPatient,
  useSendSignupCode,
  useVerifySignupCode,
  type VerifyBy,
} from "@/features/receptionist/api/mutations";
import { type Sex, sexLabels } from "@/features/receptionist/api/schemas";
import { devPrefill } from "@/features/receptionist/lib/dev-prefill";
import {
  CODE_LENGTH,
  type RegisterPatientInput,
  type RegisterPatientValues,
  registerGuardianSchema,
  registerPatientSchema,
  registerPatientSteps,
} from "@/features/receptionist/lib/schemas";
import { formatWait, useResendCooldown } from "@/hooks/use-resend-cooldown";
import { errorCode, fieldErrorMessage, getErrorMessage } from "@/lib/api";
import { NIGERIAN_MOBILE_PLACEHOLDER } from "@/lib/phone";
import { DraftNotice } from "@/components/draft-notice";
import { useFormDraft } from "@/hooks/use-form-draft";
import { HomeContactFields } from "@/components/home-contact-fields";
import { StateField } from "@/components/state-field";
import {
  emptyHomeContact,
  type HomeContactField,
  homeContactFieldOf,
  homeContactFields,
} from "@/lib/home-contact";

type Step = 1 | 2 | 3;

type Variant = "patient" | "guardian";

const steps = {
  patient: {
    1: { title: "Patient Information", description: "Tell us a little about the patient." },
    2: { title: "Verify account", description: "" },
    3: {
      title: "Address & account details",
      description: "Where they live, who to call in an emergency, and their account.",
    },
  },
  guardian: {
    1: { title: "Guardian Information", description: "Tell us a little about the guardian." },
    2: { title: "Verify contact", description: "" },
    3: {
      title: "Address & account details",
      description: "Where they live, who to call in an emergency, their NIN and password.",
    },
  },
} as const satisfies Record<Variant, Record<Step, { title: string; description: string }>>;

const TODAY = new Date();

// Every step's body is as tall as the first, so the dialog doesn't jump between them.
const bodyMinHeight = "28rem";

/** Who was just registered, for whatever comes next (e.g. booking them in). */
export type NewPatient = {
  id: string;
  hin: string;
  name: string;
  phone: string;
  email: string;
  /** The contact they log in with: the one the code went to. */
  loginWith: VerifyBy;
};

const channels = {
  phone: { by: "SMS", missing: "Didn’t get the SMS?", verify: "Verify phone number" },
  email: { by: "email", missing: "Didn’t receive the email?", verify: "Verify email" },
} as const satisfies Record<VerifyBy, { by: string; missing: string; verify: string }>;

/**
 * The three Register Patient steps, for a `FormDialog`: the patient's details, the code sent to
 * their phone or email, then NIN and password. As at patient sign-up, the code goes to the phone
 * unless "Use email instead" is picked, and that contact becomes their login. `submitLabel` names
 * the last button ("Register" by default).
 *
 * The `guardian` variant registers an adult bringing a child in, the same way. `onExit` puts a "Go back" on the first step (to wherever the flow came
 * from), and `progress` shows how far through a longer flow each step is, along the footer.
 *
 * Nobody is registered twice: if the contact already has an account, the code step says so and
 * offers `findExisting` (find them by HIN) instead of going on; a NIN another patient holds is
 * refused on the last step, with the same advice.
 */
export function RegisterPatientForm({
  onRegistered,
  submitLabel = "Register",
  variant = "patient",
  onExit,
  progress,
  findExisting,
}: {
  onRegistered: (patient: NewPatient) => void;
  submitLabel?: string;
  variant?: Variant;
  onExit?: () => void;
  progress?: (step: Step) => number;
  /** Where to go when they turn out to have an account already, e.g. "Find patient". */
  findExisting?: { label: string; onClick: () => void };
}) {
  const guardian = variant === "guardian";
  const sendCode = useSendSignupCode();
  const verifyCode = useVerifySignupCode();
  const registerPatient = useRegisterPatient();
  const registerGuardian = useRegisterGuardian();
  const pending = guardian ? registerGuardian.isPending : registerPatient.isPending;
  const [step, setStep] = useState<Step>(1);
  const [verificationToken, setVerificationToken] = useState<string>();
  // Where the code went, masked, as the API reports it.
  const [sentTo, setSentTo] = useState("");
  // The contact turned out to have an account already: don't register them again.
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  // The API refused the NIN (e.g. another patient holds it).
  const [ninRefused, setNinRefused] = useState(false);
  const cooldown = useResendCooldown();

  const form = useForm<RegisterPatientInput, unknown, RegisterPatientValues>({
    resolver: zodResolver(guardian ? registerGuardianSchema : registerPatientSchema),
    defaultValues: (guardian ? devPrefill?.registerGuardian : devPrefill?.registerPatient) ?? {
      firstName: "",
      lastName: "",
      otherName: "",
      gender: "",
      dateOfBirth: "",
      email: "",
      phone: "",
      verifyBy: "phone",
      ...emptyHomeContact,
      code: "",
      nin: "",
      password: "",
      confirmPassword: "",
    },
  });
  const { errors } = form.formState;
  // Step 1's details survive a refresh; the code, NIN and password are never kept.
  const draft = useFormDraft(form, {
    form: `receptionist:register-${variant}`,
    fields: [...registerPatientSteps[1], ...homeContactFields],
  });
  const email = useWatch({ control: form.control, name: "email" });
  const phone = useWatch({ control: form.control, name: "phone" });
  const country = useWatch({ control: form.control, name: "country" });
  const verifyBy = useWatch({ control: form.control, name: "verifyBy" });
  const channel = channels[verifyBy];
  // Where the code goes until the API says (masked).
  const codeSentTo = sentTo || (verifyBy === "phone" ? phone : email);

  const whose = guardian ? "guardian’s" : "patient’s";

  function switchContact() {
    form.setValue("verifyBy", verifyBy === "phone" ? "email" : "phone");
    // Only the chosen contact is required: an "enter it" error on the other one no longer holds.
    form.clearErrors(["phone", "email"]);
  }

  // The code is the only thing to do on step 2, so start typing straight away.
  useEffect(() => {
    if (step === 2) form.setFocus("code");
  }, [form, step]);

  /** Step 1's answers; the API takes them all when it sends the code. */
  function signupDetails() {
    const { firstName, lastName, otherName, gender, dateOfBirth, email, phone } = form.getValues();
    // Only the chosen contact is taken; the other is added later from their app.
    return {
      firstName,
      lastName,
      otherName,
      sex: gender as Sex,
      dateOfBirth,
      email: verifyBy === "email" ? email : "",
      phone: verifyBy === "phone" ? phone : "",
    };
  }

  async function continueToVerify() {
    if (!(await form.trigger([...registerPatientSteps[1]]))) return;
    sendCode.mutate(
      { details: signupDetails(), verifyBy },
      {
        onSuccess: ({ destination }) => {
          setSentTo(destination ?? "");
          setAlreadyRegistered(false);
          form.resetField("code", { defaultValue: devPrefill?.registerPatient.code ?? "" });
          setStep(2);
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  async function continueToAccount() {
    if (!(await form.trigger([...registerPatientSteps[2]]))) return;
    const { email, phone, code } = form.getValues();
    verifyCode.mutate(
      { email, phone, verifyBy, code },
      {
        onSuccess: ({ verificationToken }) => {
          setVerificationToken(verificationToken);
          setStep(3);
        },
        onError: (error) => {
          if (errorCode(error) === "account_exists") setAlreadyRegistered(true);
          else form.setError("code", { message: getErrorMessage(error) });
        },
      },
    );
  }

  function resendCode() {
    sendCode.mutate(
      { details: signupDetails(), verifyBy },
      {
        onSuccess: ({ destination }) => {
          if (destination) setSentTo(destination);
          cooldown.started();
          toast.success(`We sent a new code to ${destination ?? codeSentTo}.`);
        },
        onError: (error) => {
          if (!cooldown.refused(error)) toast.error(getErrorMessage(error));
        },
      },
    );
  }

  function onSubmit(values: RegisterPatientValues) {
    if (!verificationToken) return;
    const { firstName, lastName, otherName, gender, dateOfBirth, nin, password } = values;
    const { email, phone } = signupDetails();
    const home = {
      street: values.street,
      city: values.city,
      state: values.state,
      country: values.country,
      emergencyName: values.emergencyName,
      emergencyPhone: values.emergencyPhone,
    };
    const details = {
      firstName,
      lastName,
      otherName,
      sex: gender,
      dateOfBirth,
      phone,
      nin,
      password,
      home,
    };
    const callbacks = {
      onSuccess: ({ id, hin }: { id: string; hin: string }) => {
        draft.clear();
        onRegistered({
          id,
          hin,
          name: `${firstName} ${lastName}`,
          phone,
          email,
          loginWith: values.verifyBy,
        });
      },
      onError: (error: Error) => {
        // A NIN another patient holds: they may be registered already.
        const ninMessage = fieldErrorMessage(error, "nin");
        const homeField = Object.keys(homeContactFieldOf).find((key) =>
          fieldErrorMessage(error, key),
        );
        if (ninMessage) {
          setNinRefused(true);
          form.setError("nin", { message: ninMessage });
        } else if (homeField) {
          form.setError(homeContactFieldOf[homeField] as HomeContactField, {
            message: fieldErrorMessage(error, homeField),
          });
        } else if (fieldErrorMessage(error, "phone")) {
          // Someone else took the number after the code step; never say an account exists.
          toast.error("This phone number can’t be used. Go back and try another one.");
        } else {
          toast.error(getErrorMessage(error));
        }
      },
    };
    if (guardian) {
      registerGuardian.mutate({ ...details, email: email || null, verificationToken }, callbacks);
    } else {
      registerPatient.mutate({ ...details, email, verificationToken }, callbacks);
    }
  }

  return (
    <form
      // Enter on steps 1 and 2 moves on (checking that step) rather than submitting the form.
      onSubmit={
        step === 3
          ? form.handleSubmit(onSubmit)
          : (event) => {
              event.preventDefault();
              void (step === 1 ? continueToVerify() : continueToAccount());
            }
      }
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <FormDialogHeader
        title={
          step === 2 && alreadyRegistered
            ? "Already registered"
            : step === 2 && guardian
              ? channel.verify
              : steps[variant][step].title
        }
        description={
          step === 2
            ? alreadyRegistered
              ? ""
              : `Enter the ${CODE_LENGTH}-digit code sent by ${channel.by} to ${codeSentTo}.`
            : steps[variant][step].description
        }
        // A longer flow shows its own progress along the footer instead.
        progress={progress ? undefined : { step, total: 3 }}
      />

      {step === 1 && (
        <FormDialogBody minHeight={bodyMinHeight}>
          <DraftNotice restored={draft.restored} onDiscard={draft.discard} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field data-invalid={!!errors.firstName}>
              <FieldLabel htmlFor="patientFirstName" className="gap-1">
                First name <RequiredMark />
              </FieldLabel>
              <Input
                id="patientFirstName"
                autoComplete="off"
                placeholder="E.g. John"
                aria-required
                aria-invalid={!!errors.firstName}
                className="bg-card"
                {...form.register("firstName")}
              />
              <FieldError errors={[errors.firstName]} />
            </Field>

            <Field data-invalid={!!errors.lastName}>
              <FieldLabel htmlFor="patientLastName" className="gap-1">
                Last name <RequiredMark />
              </FieldLabel>
              <Input
                id="patientLastName"
                autoComplete="off"
                placeholder="E.g. Doe"
                aria-required
                aria-invalid={!!errors.lastName}
                className="bg-card"
                {...form.register("lastName")}
              />
              <FieldError errors={[errors.lastName]} />
            </Field>

            <Field>
              <FieldLabel htmlFor="patientOtherName">Other name</FieldLabel>
              <Input
                id="patientOtherName"
                autoComplete="off"
                placeholder="E.g. John"
                className="bg-card"
                {...form.register("otherName")}
              />
            </Field>

            <Controller
              name="gender"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="patientGender" className="gap-1">
                    Gender <RequiredMark />
                  </FieldLabel>
                  <Select
                    name={field.name}
                    items={sexLabels}
                    value={field.value || null}
                    onValueChange={(value) => field.onChange(value ?? "")}
                  >
                    <SelectTrigger
                      id="patientGender"
                      aria-required
                      aria-invalid={fieldState.invalid}
                      onBlur={field.onBlur}
                      className="w-full bg-card"
                    >
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(sexLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          </div>

          <Controller
            name="dateOfBirth"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="patientDateOfBirth" className="gap-1">
                  Date of birth <RequiredMark />
                </FieldLabel>
                <DateInput
                  ref={field.ref}
                  id="patientDateOfBirth"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  max={TODAY}
                  invalid={fieldState.invalid}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          {/* One contact (the phone first), as at sign-up: the code goes to it. */}
          {verifyBy === "phone" ? (
            <Field data-invalid={!!errors.phone}>
              <FieldLabel htmlFor="patientPhone" className="gap-1">
                Phone Number <RequiredMark />
              </FieldLabel>
              <InputGroup className="bg-card">
                <InputGroupAddon>
                  <PhoneIcon className="size-5" />
                </InputGroupAddon>
                <InputGroupInput
                  id="patientPhone"
                  type="tel"
                  autoComplete="off"
                  placeholder={NIGERIAN_MOBILE_PLACEHOLDER}
                  aria-required
                  aria-invalid={!!errors.phone}
                  {...form.register("phone")}
                />
              </InputGroup>
              <FieldError errors={[errors.phone]} />
              <CodeGoesHere onSwitch={switchContact} switchLabel="Use email instead">
                {`The code is texted to this number, and it becomes the ${whose} login.`}
              </CodeGoesHere>
            </Field>
          ) : (
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="patientEmail" className="gap-1">
                Email <RequiredMark />
              </FieldLabel>
              <InputGroup className="bg-card">
                <InputGroupAddon>
                  <EnvelopeSimpleIcon className="size-5" />
                </InputGroupAddon>
                <InputGroupInput
                  id="patientEmail"
                  type="email"
                  autoComplete="off"
                  placeholder="you@email.com"
                  aria-required
                  aria-invalid={!!errors.email}
                  {...form.register("email")}
                />
              </InputGroup>
              <FieldError errors={[errors.email]} />
              <CodeGoesHere onSwitch={switchContact} switchLabel="Use phone number instead">
                {`The code is emailed here, and it becomes the ${whose} login.`}
              </CodeGoesHere>
            </Field>
          )}
        </FormDialogBody>
      )}

      {step === 2 && alreadyRegistered && (
        <FormDialogBody
          minHeight={bodyMinHeight}
          className="items-center justify-center text-center"
        >
          <span className="grid size-14 place-content-center rounded-full bg-info-100 text-info-600">
            <UserCircleCheckIcon className="size-7" />
          </span>
          <div className="flex max-w-sm flex-col gap-2">
            <p className="type-title-sm text-fg-heading">
              {codeSentTo} already has a DocuHealth account
            </p>
            <p className="type-body-sm-regular text-fg-caption">
              Don’t register {guardian ? "the guardian" : "them"} again. Ask for their HIN (it’s in
              their DocuHealth app, or they can reset their password to get back in) and find them
              by it.
            </p>
          </div>
        </FormDialogBody>
      )}

      {step === 2 && !alreadyRegistered && (
        <FormDialogBody minHeight={bodyMinHeight}>
          <Controller
            name="code"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <InputOTP
                  ref={field.ref}
                  maxLength={CODE_LENGTH}
                  pattern={REGEXP_ONLY_DIGITS}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-label="Verification code"
                  aria-invalid={fieldState.invalid}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  containerClassName="w-full"
                >
                  <InputOTPGroup className="w-full gap-3">
                    {Array.from({ length: CODE_LENGTH }, (_, index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                        placeholder="-"
                        aria-invalid={fieldState.invalid}
                        className="h-18 flex-1 rounded-md border bg-card type-accent-h2 text-fg-heading first:rounded-l-md last:rounded-r-md short:h-14"
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <p className="text-center type-body-sm-regular text-muted-foreground">
            {channel.missing}{" "}
            <button
              type="button"
              onClick={resendCode}
              disabled={sendCode.isPending || cooldown.secondsLeft > 0}
              className="text-primary underline underline-offset-2 disabled:opacity-50"
            >
              {cooldown.secondsLeft > 0
                ? `Resend Code in ${formatWait(cooldown.secondsLeft)}`
                : "Resend Code"}
            </button>
          </p>
        </FormDialogBody>
      )}

      {step === 3 && (
        <FormDialogBody minHeight={bodyMinHeight}>
          <HomeContactFields
            idPrefix="patient-"
            fields={{
              street: { input: form.register("street"), error: errors.street },
              city: { input: form.register("city"), error: errors.city },
              country: { input: form.register("country"), error: errors.country },
              emergencyName: { input: form.register("emergencyName"), error: errors.emergencyName },
              emergencyPhone: {
                input: form.register("emergencyPhone"),
                error: errors.emergencyPhone,
              },
            }}
            state={
              <StateField
                control={form.control}
                name="state"
                country={country}
                id="patient-state"
              />
            }
          />
          <Field data-invalid={!!errors.nin}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="patientNin" className="gap-1">
                NIN <RequiredMark />
              </FieldLabel>
              <NinHint />
            </div>
            <InputGroup className="bg-card">
              <InputGroupAddon>
                <IdentificationCardIcon className="size-5" />
              </InputGroupAddon>
              <InputGroupInput
                id="patientNin"
                inputMode="numeric"
                autoComplete="off"
                placeholder={guardian ? "000-000-000-00" : "000-000-0000"}
                aria-required
                aria-invalid={!!errors.nin}
                {...form.register("nin")}
              />
            </InputGroup>
            <FieldError errors={[errors.nin]} />
            {ninRefused && (
              <p className="type-caption text-fg-caption">
                If this NIN belongs to someone already on DocuHealth, don’t register them again:
                find them by their HIN.
              </p>
            )}
          </Field>

          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="patientPassword" className="gap-1">
              Password <RequiredMark />
            </FieldLabel>
            <InputGroup className="bg-card">
              <InputGroupAddon>
                <LockIcon className="size-5" />
              </InputGroupAddon>
              <PasswordGroupInput
                id="patientPassword"
                autoComplete="new-password"
                placeholder="Enter password"
                aria-required
                aria-invalid={!!errors.password}
                {...form.register("password")}
              />
            </InputGroup>
            <FieldError errors={[errors.password]} />
          </Field>

          <Field data-invalid={!!errors.confirmPassword}>
            <FieldLabel htmlFor="patientConfirmPassword" className="gap-1">
              Confirm Password <RequiredMark />
            </FieldLabel>
            <InputGroup className="bg-card">
              <InputGroupAddon>
                <LockIcon className="size-5" />
              </InputGroupAddon>
              <PasswordGroupInput
                id="patientConfirmPassword"
                autoComplete="new-password"
                placeholder="Enter password"
                aria-required
                aria-invalid={!!errors.confirmPassword}
                {...form.register("confirmPassword")}
              />
            </InputGroup>
            <FieldError errors={[errors.confirmPassword]} />
          </Field>
        </FormDialogBody>
      )}

      <FormDialogFooter
        onBack={
          step === 1
            ? onExit
            : step === 2 || guardian
              ? () => {
                  setAlreadyRegistered(false);
                  setStep(1);
                }
              : undefined
        }
        backLabel={onExit ? "Go Back" : undefined}
        progress={progress?.(step)}
      >
        {step === 1 && (
          <Button
            key="continue"
            type="button"
            loading={sendCode.isPending}
            onClick={() => void continueToVerify()}
            className="h-11 px-5 type-heading-sm"
          >
            Continue
            <CaretRightIcon data-icon="inline-end" />
          </Button>
        )}
        {step === 2 && alreadyRegistered && findExisting && (
          <Button
            key="find"
            type="button"
            onClick={findExisting.onClick}
            className="h-11 px-5 type-heading-sm"
          >
            {findExisting.label}
            <CaretRightIcon data-icon="inline-end" />
          </Button>
        )}
        {step === 2 && !alreadyRegistered && (
          <Button
            key="verify"
            type="button"
            loading={verifyCode.isPending}
            onClick={() => void continueToAccount()}
            className="h-11 px-5 type-heading-sm"
          >
            Continue
            <CaretRightIcon data-icon="inline-end" />
          </Button>
        )}
        {step === 3 && (
          <Button
            key="register"
            type="submit"
            loading={pending}
            className="h-11 px-5 type-heading-sm"
          >
            {submitLabel}
            <CaretRightIcon data-icon="inline-end" />
          </Button>
        )}
      </FormDialogFooter>
    </form>
  );
}
