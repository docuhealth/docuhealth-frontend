import { useState } from "react";
import { FormDialog, FormDialogHeader } from "@/components/dashboard/form-dialog";
import type { FoundPatient } from "@/features/receptionist/api/schemas";
import { CheckInStep } from "@/features/receptionist/components/check-in-step";
import { PatientLookup } from "@/features/receptionist/components/patient-lookup";

/**
 * Check-in patient: the receptionist types a HIN and, once it's complete, sees the patient it
 * belongs to (a link to their profile, and Check in), or a prompt to register them if there's no
 * one. Check in then asks which due appointment, if any, they came for.
 */
export function CheckInDialog({
  open,
  onOpenChange,
  onRegisterPatient,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRegisterPatient: () => void;
}) {
  const [patient, setPatient] = useState<FoundPatient | null>(null);
  const change = (next: boolean) => {
    if (!next) setPatient(null);
    onOpenChange(next);
  };
  return (
    <FormDialog open={open} onOpenChange={change}>
      <FormDialogHeader
        title="Check-in patient"
        description={patient ? "Choose the visit" : "Enter patient HIN"}
      />
      {/* Remounts on each open, so the HIN starts fresh. */}
      {open &&
        (patient ? (
          <CheckInStep
            patient={patient}
            onBack={() => setPatient(null)}
            onDone={() => change(false)}
          />
        ) : (
          <PatientLookup
            inputId="checkInHin"
            onCheckIn={setPatient}
            onRegisterPatient={() => {
              change(false);
              onRegisterPatient();
            }}
          />
        ))}
    </FormDialog>
  );
}
