import { DevicesIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Button } from "@/components/ui/button";
import type { Device } from "@/features/patient/api/pending-settings";
import { DeviceIcon } from "@/features/patient/components/device-icon";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { SignOutDeviceDialog } from "@/features/patient/components/sign-out-device-dialog";
import { Tag } from "@/features/patient/components/tag";
import { deviceLine } from "@/features/patient/lib/settings";

/** MY DEVICES: where the account is signed in; any but this one can be signed out. */
export function SettingsDevicesCard({ devices }: { devices: Device[] | undefined }) {
  const [signingOut, setSigningOut] = useState<Device | null>(null);

  return (
    <section aria-label="My devices" className="flex flex-col gap-2">
      <SectionLabel>My devices</SectionLabel>
      {!devices ? (
        <ListSkeleton rows={2} />
      ) : devices.length === 0 ? (
        <div className="rounded-xl border bg-card">
          {/* TODO(api): no list of signed-in devices yet. */}
          <PatientEmpty
            icon={<DevicesIcon />}
            title="No devices to show"
            description="The phones, tablets and computers signed in to your account will show here."
          />
        </div>
      ) : (
        <RecordList label="My devices">
          {devices.map((device) => (
            <SettingRow
              key={device.id}
              icon={<DeviceIcon kind={device.kind} />}
              title={device.name}
              detail={deviceLine(device)}
              control={
                device.current ? (
                  <Tag tone="brand">This device</Tag>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Sign out ${device.name}`}
                    onClick={() => setSigningOut(device)}
                    className="type-body-sm-medium text-error-500 hover:bg-error-100 hover:text-error-700"
                  >
                    Sign out
                  </Button>
                )
              }
            />
          ))}
        </RecordList>
      )}
      {signingOut && (
        <SignOutDeviceDialog device={signingOut} onClose={() => setSigningOut(null)} />
      )}
    </section>
  );
}
