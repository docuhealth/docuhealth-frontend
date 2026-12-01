import { SignOutIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { useLogOut } from "@/hooks/use-log-out";

/** "Log out?": ends the session on this device (`POST /api/auth/logout`). */
export function LogOutDialog({ onClose }: { onClose: () => void }) {
  const logOut = useLogOut();
  const [pending, setPending] = useState(false);
  return (
    <ConfirmDialog
      tone="danger"
      icon={<SignOutIcon />}
      title="Log out?"
      confirmLabel="Log out"
      pending={pending}
      onClose={onClose}
      onConfirm={() => {
        setPending(true);
        void logOut();
      }}
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        You’ll need your HIN and password to log back in on this device.
      </DialogDescription>
    </ConfirmDialog>
  );
}
