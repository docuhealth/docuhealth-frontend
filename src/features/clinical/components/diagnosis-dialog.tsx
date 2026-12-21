import { toast } from "sonner";
import {
  type RecordVisit,
  type StaffCondition,
  useRecordDiagnosis,
} from "@/features/clinical/api/health-records";
import { FieldsDialog } from "@/features/clinical/components/fields-dialog";
import { diagnosisFields, recordBody } from "@/features/clinical/lib/health-records";
import { getErrorMessage } from "@/lib/api";

/**
 * The doctor's diagnosis in this visit, of a condition already on the patient's list
 * (`condition`, which it confirms) or a new one (added as confirmed). It's filed with the visit's
 * records; the patient sees only the condition.
 */
export function DiagnosisDialog({
  visit,
  open,
  condition,
  onClose,
}: {
  visit: RecordVisit;
  open: boolean;
  condition: StaffCondition | null;
  onClose: () => void;
}) {
  const diagnose = useRecordDiagnosis(visit);
  const fields = diagnosisFields(!!condition);
  return (
    <FieldsDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={condition ? `Diagnose ${condition.name}` : "Diagnose"}
      description={
        condition
          ? "It’s filed with this visit’s records and confirms the condition."
          : "It’s filed with this visit’s records and added to the patient’s conditions, confirmed."
      }
      fields={fields}
      values={
        condition ? { severity: condition.severity, body_site: condition.bodySite } : undefined
      }
      saveLabel="Save diagnosis"
      pending={diagnose.isPending}
      onSave={(values) =>
        diagnose.mutate(
          {
            ...recordBody(fields, values),
            ...(condition ? { condition: condition.id, name: condition.name } : {}),
          },
          {
            onSuccess: () => {
              toast.success("The diagnosis is saved.");
              onClose();
            },
            onError: (error) => toast.error(getErrorMessage(error)),
          },
        )
      }
    />
  );
}
