import { FormDialog, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { CheckInStep } from "@/features/receptionist/components/check-in-step";

/** Check in from a patient's profile: which due appointment, if any, they came for. */
export function CheckInPatientDialog({
  patient,
  open,
  onOpenChange,
}: {
  patient: { hin: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      <FormDialogHeader title="Check-in patient" description="Choose the visit" />
      {open && <CheckInStep patient={patient} onDone={() => onOpenChange(false)} />}
    </FormDialog>
  );
}
