import { XIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { type Device, useSignOutDevice } from "@/features/patient/api/pending-settings";
import { DeviceIcon } from "@/features/patient/components/device-icon";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { deviceLastActive } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";

/** "Sign out of iPad?": the device needs the HIN and password to sign in again. */
export function SignOutDeviceDialog({ device, onClose }: { device: Device; onClose: () => void }) {
  const signOut = useSignOutDevice();
  return (
    <ConfirmDialog
      tone="danger"
      icon={<XIcon weight="bold" />}
      title={`Sign out of ${device.name}?`}
      confirmLabel="Sign out"
      pending={signOut.isPending}
      onClose={onClose}
      onConfirm={() =>
        signOut.mutate(device.id, {
          onSuccess: () => {
            toast.success(`${device.name} is signed out.`);
            onClose();
          },
          onError: (error) => toast.error(getErrorMessage(error)),
        })
      }
    >
      <DialogDescription className="type-body-sm-regular text-fg-body">
        Anyone using this {device.name} will need your HIN and password to sign in again.
      </DialogDescription>
      <RecordList label="Device">
        <SettingRow
          icon={<DeviceIcon kind={device.kind} />}
          title={device.name}
          detail={deviceLastActive(device)}
        />
      </RecordList>
    </ConfirmDialog>
  );
}
