import { NotePencilIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { AdmissionNoteDialog } from "@/features/clinical/components/note-dialogs";

/** The patient, and the admission the note is for. */
type Patient = { hin: string; name: string; admissionId: string };

/**
 * "This patient was newly admitted": the nursing admission note comes before any other nursing
 * work on an admission. Shown when a nurse opens such a patient, or when the API refuses one of
 * their tasks for it; "Write admission note" opens the note right here. `patient` null closes it.
 */
export function AdmissionNotePrompt({
  patient,
  onClose,
}: {
  patient: Patient | null;
  onClose: () => void;
}) {
  const [writing, setWriting] = useState<Patient | null>(null);

  function write() {
    if (!patient) return;
    setWriting(patient);
    onClose();
  }

  return (
    <>
      {patient && (
        <ConfirmDialog
          tone="brand"
          icon={<NotePencilIcon />}
          title="Add the nursing admission note"
          confirmLabel="Write admission note"
          onConfirm={write}
          pending={false}
          onClose={onClose}
        >
          <DialogDescription className="type-body-sm-regular text-fg-body">
            {patient.name} was newly admitted to your ward. Write their admission note first: their
            nursing tasks open once it’s saved.
          </DialogDescription>
        </ConfirmDialog>
      )}
      <AdmissionNoteDialog
        open={!!writing}
        onOpenChange={(open) => !open && setWriting(null)}
        target={
          writing
            ? { hin: writing.hin, admissionId: writing.admissionId, patientName: writing.name }
            : { hin: "", admissionId: "", patientName: "" }
        }
      />
    </>
  );
}
