import { TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import {
  type FormerDependant,
  useRemoveFormerDependant,
} from "@/features/patient/api/pending-family";
import { getErrorMessage } from "@/lib/api";

/** Take someone who's now an adult off the patient's Family & proxy list. */
export function DependantRemoveDialog({
  person,
  onClose,
  onRemoved,
}: {
  person: FormerDependant;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const remove = useRemoveFormerDependant();
  return (
    <ConfirmDialog
      tone="danger"
      icon={<TrashIcon />}
      title="Remove dependent"
      confirmLabel="Remove"
      pending={remove.isPending}
      onClose={onClose}
      onConfirm={() =>
        remove.mutate(person.hin, {
          onSuccess: () => {
            toast.success(`${person.name} is off your list`);
            onRemoved();
          },
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        {person.name} will no longer show in your Family & proxy. Their account and health record
        stay as they are, and they can still share access with you later.
      </DialogDescription>
    </ConfirmDialog>
  );
}
