import { ProhibitIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { type Share, useStopShare } from "@/features/patient/api/sharing";
import { sharedItems } from "@/features/patient/lib/sharing";
import { getErrorMessage } from "@/lib/api";

/**
 * "Stop sharing?": once confirmed the share ends and its access code stops working. With
 * `onStopped` (e.g. to show "Sharing stopped") that's called instead of a toast.
 */
export function ShareStopDialog({
  share,
  onClose,
  onStopped,
}: {
  share: Share;
  onClose: () => void;
  onStopped?: () => void;
}) {
  const stop = useStopShare();
  return (
    <ConfirmDialog
      tone="danger"
      icon={<ProhibitIcon />}
      title="Stop sharing?"
      confirmLabel="Stop sharing"
      pending={stop.isPending}
      onClose={onClose}
      onConfirm={() =>
        stop.mutate(share.id, {
          onSuccess: () => {
            onClose();
            if (onStopped) onStopped();
            else toast.success(`You’ve stopped sharing with ${share.recipient.name}.`);
          },
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        {share.recipient.name} will no longer see your {sharedItems(share.items).toLowerCase()}.
        They lose access straight away, and their access code stops working.
      </DialogDescription>
    </ConfirmDialog>
  );
}
