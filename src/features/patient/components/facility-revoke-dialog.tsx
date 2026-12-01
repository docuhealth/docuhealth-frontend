import { ProhibitIcon } from "@phosphor-icons/react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";

/** "Turn off access?" before a facility stops seeing the record. */
export function FacilityRevokeDialog({
  name,
  pending,
  onConfirm,
  onClose,
}: {
  name: string;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ConfirmDialog
      tone="danger"
      icon={<ProhibitIcon />}
      title="Turn off access?"
      confirmLabel="Turn off access"
      pending={pending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        {name} won’t be able to see your record from now on. Records it already holds, which
        hospitals must keep by law, aren’t deleted. You can turn access back on at any time.
      </DialogDescription>
    </ConfirmDialog>
  );
}
