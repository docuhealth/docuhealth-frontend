import { KeyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type ReceivedShare, useAcceptShare } from "@/features/shared-records/api/shared-records";
import { getErrorMessage, isThrottled } from "@/lib/api";

/** Letters and digits only, upper case: "7k4 92q" → "7K492Q". */
const cleaned = (code: string) => code.replace(/[^a-z0-9]/gi, "").toUpperCase();

/**
 * "Enter access code": the 6 characters a patient gave, to read what they shared. A code works
 * once, within 7 days of the patient sharing, and only for the person it names; a refused code
 * says no more than that. Once accepted, `onAccepted` opens the share.
 */
export function AccessCodeDialog({
  open,
  onOpenChange,
  onAccepted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAccepted: (share: ReceivedShare) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Remounts on each open, so it starts empty. */}
      {open && <AccessCodeForm onAccepted={onAccepted} />}
    </FormDialog>
  );
}

function AccessCodeForm({ onAccepted }: { onAccepted: (share: ReceivedShare) => void }) {
  const accept = useAcceptShare();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        if (cleaned(code).length !== 6) {
          setError("Enter the 6-character code the patient gave you.");
          return;
        }
        setError(null);
        accept.mutate(code, {
          onSuccess: onAccepted,
          onError: (failure) =>
            setError(
              isThrottled(failure)
                ? "Too many tries. Wait a while, then try again."
                : getErrorMessage(failure),
            ),
        });
      }}
    >
      <FormDialogHeader
        title="Enter access code"
        description="A patient who shared their record with you gave you a code. Enter it to see what they shared."
      />
      <FormDialogBody>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="access-code">Access code</FieldLabel>
          <Input
            id="access-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            placeholder="7K4-92Q"
            aria-invalid={!!error}
            className="bg-card text-center type-h4 tracking-widest uppercase"
          />
          {error ? (
            <FieldError>{error}</FieldError>
          ) : (
            <FieldDescription>
              It works once, within 7 days of the patient sharing their record.
            </FieldDescription>
          )}
        </Field>
      </FormDialogBody>
      <FormDialogFooter>
        <Button type="submit" loading={accept.isPending} className="h-11 px-5 type-heading-sm">
          <KeyIcon data-icon="inline-start" />
          Open record
        </Button>
      </FormDialogFooter>
    </form>
  );
}
