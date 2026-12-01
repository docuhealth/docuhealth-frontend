import { useState } from "react";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { type AutoLock, autoLockChoices } from "@/features/patient/api/pending-settings";
import { autoLockLabels } from "@/features/patient/lib/settings";

/** "Auto-lock": how long the app waits before it locks. Done saves the choice. */
export function AutoLockDialog({
  value,
  pending,
  onSave,
  onClose,
}: {
  value: AutoLock;
  pending: boolean;
  onSave: (choice: AutoLock) => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState(value);
  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogHeader
        title="Auto-lock"
        description="Lock the app when you haven’t used it for a while."
      />
      <FormDialogBody>
        <RadioGroup
          aria-label="Auto-lock"
          value={choice}
          onValueChange={(next) => setChoice(next as AutoLock)}
          className="flex flex-col gap-0 divide-y"
        >
          {autoLockChoices.map((option) => (
            <FieldLabel
              key={option}
              htmlFor={`auto-lock-${option}`}
              className="flex items-center justify-between gap-3 py-3 font-normal"
            >
              <span className="type-body-sm-regular text-fg-heading">{autoLockLabels[option]}</span>
              <RadioGroupItem value={option} id={`auto-lock-${option}`} />
            </FieldLabel>
          ))}
        </RadioGroup>
      </FormDialogBody>
      <FormDialogFooter>
        <Button
          type="button"
          loading={pending}
          onClick={() => onSave(choice)}
          className="h-11 px-5 type-heading-sm"
        >
          Done
        </Button>
      </FormDialogFooter>
    </FormDialog>
  );
}
