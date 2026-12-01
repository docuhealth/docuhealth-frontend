import { XIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { type Device, useSignOutOtherDevices } from "@/features/patient/api/pending-settings";
import { DeviceIcon } from "@/features/patient/components/device-icon";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { deviceLastActive } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";

/** "Sign out other devices?": every device but this one, listed, signed out at once. */
export function SignOutOthersDialog({
  current,
  others,
  onClose,
}: {
  current: Device | undefined;
  others: Device[];
  onClose: () => void;
}) {
  const signOut = useSignOutOtherDevices();
  return (
    <ConfirmDialog
      tone="danger"
      icon={<XIcon weight="bold" />}
      title="Sign out other devices?"
      confirmLabel="Sign out"
      pending={signOut.isPending}
      onClose={onClose}
      onConfirm={() =>
        signOut.mutate(undefined, {
          onSuccess: () => {
            toast.success("Your other devices are signed out.");
            onClose();
          },
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        You’ll stay signed in on {current ? `this ${current.name}` : "this device"}. These devices
        will be signed out straight away:
      </DialogDescription>
      <RecordList label="Devices to sign out">
        {others.map((device) => (
          <SettingRow
            key={device.id}
            icon={<DeviceIcon kind={device.kind} />}
            title={device.name}
            detail={deviceLastActive(device)}
          />
        ))}
      </RecordList>
    </ConfirmDialog>
  );
}
