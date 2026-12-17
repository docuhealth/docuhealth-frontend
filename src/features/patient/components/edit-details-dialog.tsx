import { zodResolver } from "@hookform/resolvers/zod";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormDialog, FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { RequiredMark } from "@/components/required-mark";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUpdateDetails } from "@/features/patient/api/account";
import type { AccountProfile } from "@/features/patient/api/pending-settings";
import { WideDialogFooter } from "@/features/patient/components/wide-dialog-footer";
import {
  changedDetails,
  type DetailsValues,
  detailsSchema,
  formatBirthDate,
  genderLabels,
  maskedNin,
} from "@/features/patient/lib/settings";
import { fieldErrorMessage, getErrorMessage } from "@/lib/api";
import { NIGERIA_STATES } from "@/lib/locations";

const stateItems = Object.fromEntries(NIGERIA_STATES.map((state) => [state, state]));

/** The form's fields, by the API field a 400 names. */
const apiFields = {
  gender: "gender",
  street: "street",
  city: "city",
  state: "state",
  emergency_contact_name: "emergencyName",
  emergency_contact_phone: "emergencyPhone",
} as const satisfies Record<string, keyof DetailsValues>;

/**
 * "Edit details" (`PATCH /api/patients/profile`, only what changed): the name, NIN and date of
 * birth are locked, and so is the sex once the NIN is verified (the front desk corrects them).
 * The address and emergency contact can change.
 */
export function EditDetailsDialog({
  name,
  profile,
  onClose,
}: {
  name: string;
  profile: AccountProfile;
  onClose: () => void;
}) {
  const update = useUpdateDetails();
  const initial = {
    gender: profile.gender ?? undefined,
    street: profile.street ?? "",
    city: profile.city ?? "",
    state: profile.state ?? "",
    emergencyName: profile.emergencyName ?? "",
    emergencyPhone: profile.emergencyPhone ?? "",
  };
  const form = useForm<DetailsValues>({
    resolver: zodResolver(detailsSchema),
    defaultValues: initial,
  });
  // A verified NIN locks the sex too; a blank one (not read back yet) can still be chosen.
  const sexLocked = profile.ninVerified && !!profile.gender;
  const { errors } = form.formState;

  const locked = (id: string, label: string, value: string) => (
    <Field>
      <FieldLabel htmlFor={id} className="gap-1">
        {label} <RequiredMark />
      </FieldLabel>
      <InputGroup>
        <InputGroupInput id={id} value={value} disabled readOnly />
        <InputGroupAddon align="inline-end">
          <LockSimpleIcon aria-label="Can’t be changed" />
        </InputGroupAddon>
      </InputGroup>
    </Field>
  );

  const select = (
    field: "gender" | "state",
    label: string,
    items: Record<string, string>,
    placeholder: string,
  ) => (
    <Controller
      name={field}
      control={form.control}
      render={({ field: control, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`details-${field}`} className="gap-1">
            {label} <RequiredMark />
          </FieldLabel>
          <Select
            name={control.name}
            items={items}
            value={control.value || null}
            onValueChange={(value) => control.onChange(value ?? "")}
            required
          >
            <SelectTrigger
              id={`details-${field}`}
              aria-invalid={fieldState.invalid}
              onBlur={control.onBlur}
              className="w-full bg-card"
            >
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(items).map(([value, text]) => (
                <SelectItem key={value} value={value}>
                  {text}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  );

  const text = (
    field: "street" | "city" | "emergencyName" | "emergencyPhone",
    label: string,
    autoComplete: string,
    type = "text",
  ) => (
    <Field data-invalid={!!errors[field]}>
      <FieldLabel htmlFor={`details-${field}`} className="gap-1">
        {label} <RequiredMark />
      </FieldLabel>
      <Input
        id={`details-${field}`}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={!!errors[field]}
        className="bg-card"
        {...form.register(field)}
      />
      <FieldError errors={[errors[field]]} />
    </Field>
  );

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit((values) => {
          const changed = changedDetails(values, initial);
          if (!Object.keys(changed).length) return onClose();
          update.mutate(changed, {
            onSuccess: () => {
              toast.success("Your details are updated.");
              onClose();
            },
            onError: (error) => {
              const refused = Object.entries(apiFields).filter(([apiField, field]) => {
                const message = fieldErrorMessage(error, apiField);
                if (message) form.setError(field, { message });
                return !!message;
              });
              if (!refused.length) toast.error(getErrorMessage(error));
            },
          });
        })}
      >
        <FormDialogHeader title="Edit details" description="Update your personal details." />
        <FormDialogBody>
          {locked("details-name", "Full Name", name)}
          {/* TODO(api): the NIN and date of birth can't be read back, so they may be blank. */}
          {locked("details-nin", "NIN", profile.ninLastFour ? maskedNin(profile.ninLastFour) : "")}
          <div className="grid gap-5 sm:grid-cols-2">
            {locked(
              "details-dob",
              "Date of birth",
              profile.dob ? formatBirthDate(profile.dob) : "",
            )}
            {sexLocked && profile.gender
              ? locked("details-gender", "Gender", genderLabels[profile.gender])
              : select("gender", "Gender", genderLabels, "Select")}
          </div>
          {profile.ninVerified && (
            <p className="type-caption text-fg-caption">
              Your name, date of birth and sex are locked once your NIN is verified. Ask the front
              desk to correct them.
            </p>
          )}
          {text("street", "Street address", "street-address")}
          <div className="grid gap-5 sm:grid-cols-2">
            {text("city", "City / town", "address-level2")}
            {select("state", "State", stateItems, "Select state")}
          </div>
          <h3 className="type-heading-sm text-fg-heading">In an emergency</h3>
          <div className="grid gap-5 sm:grid-cols-2">
            {text("emergencyName", "Emergency contact’s name", "off")}
            {text("emergencyPhone", "Emergency contact’s phone", "off", "tel")}
          </div>
        </FormDialogBody>
        <WideDialogFooter>
          <Button type="submit" loading={update.isPending} className="type-heading-sm">
            Save Changes
          </Button>
        </WideDialogFooter>
      </form>
    </FormDialog>
  );
}
