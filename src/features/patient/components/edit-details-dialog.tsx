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
  type DetailsValues,
  detailsSchema,
  formatBirthDate,
  genderLabels,
  maskedNin,
} from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";
import { NIGERIA_STATES } from "@/lib/locations";

const stateItems = Object.fromEntries(NIGERIA_STATES.map((state) => [state, state]));

/**
 * "Edit details": the name, NIN and date of birth are locked; the sex and address can change
 * (`PATCH /api/patients/update`).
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
  const form = useForm<DetailsValues>({
    resolver: zodResolver(detailsSchema),
    defaultValues: {
      gender: profile.gender ?? undefined,
      street: profile.street ?? "",
      city: profile.city ?? "",
      state: profile.state ?? "",
    },
  });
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

  const text = (field: "street" | "city", label: string, autoComplete: string) => (
    <Field data-invalid={!!errors[field]}>
      <FieldLabel htmlFor={`details-${field}`} className="gap-1">
        {label} <RequiredMark />
      </FieldLabel>
      <Input
        id={`details-${field}`}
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
        onSubmit={form.handleSubmit((values) =>
          update.mutate(values, {
            onSuccess: () => {
              toast.success("Your details are updated.");
              onClose();
            },
            onError: (error) => toast.error(getErrorMessage(error)),
          }),
        )}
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
            {select("gender", "Gender", genderLabels, "Select")}
          </div>
          {text("street", "Street address", "street-address")}
          <div className="grid gap-5 sm:grid-cols-2">
            {text("city", "City / town", "address-level2")}
            {select("state", "State", stateItems, "Select state")}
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
