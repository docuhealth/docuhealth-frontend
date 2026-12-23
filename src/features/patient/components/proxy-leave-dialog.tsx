import { SignOutIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { type ProxyGrant, useProxyAction } from "@/features/patient/api/family";
import { pronoun } from "@/features/patient/lib/family";
import { getErrorMessage } from "@/lib/api";

/** "Stop access": are you sure you want to stop acting for the person who gave this grant? */
export function ProxyLeaveDialog({
  grant,
  onClose,
  onLeft,
}: {
  grant: ProxyGrant;
  onClose: () => void;
  onLeft: () => void;
}) {
  const act = useProxyAction();
  const person = grant.grantedBy;
  return (
    <ConfirmDialog
      tone="danger"
      icon={<SignOutIcon />}
      title="Stop access"
      confirmLabel="Stop access"
      onConfirm={() =>
        act.mutate(
          { id: grant.id, action: "leave" },
          {
            onSuccess: () => {
              toast.success(`You no longer have access for ${person.firstName}`);
              onLeft();
            },
            onError: (error) => toast.error(getErrorMessage(error)),
          },
        )
      }
      pending={act.isPending}
      onClose={onClose}
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        Are you sure? You won’t be able to act for {person.name} any more, and we’ll let{" "}
        {pronoun(person.gender)} know. Only {person.firstName} can give you access again.
      </DialogDescription>
    </ConfirmDialog>
  );
}
