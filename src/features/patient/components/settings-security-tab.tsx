import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { devicesQuery } from "@/features/patient/api/pending-settings";
import { SettingsActivityCard } from "@/features/patient/components/settings-activity-card";
import { SettingsDevicesCard } from "@/features/patient/components/settings-devices-card";
import { SettingsSignInCard } from "@/features/patient/components/settings-sign-in-card";
import { SignOutOthersDialog } from "@/features/patient/components/sign-out-others-dialog";
import { otherDevices } from "@/features/patient/lib/settings";

/**
 * Security & devices: sign-in choices and the signed-in devices on the left, recent activity
 * and "Sign out of all other devices" on the right. TODO(api): all from `pending-settings.ts`.
 */
export function SettingsSecurityTab() {
  const { data, isError } = useQuery(devicesQuery());
  const devices = data ?? (isError ? [] : undefined);
  const others = devices ? otherDevices(devices) : [];
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-6">
        <SettingsSignInCard />
        <SettingsDevicesCard devices={devices} />
      </div>
      <div className="flex flex-col gap-4">
        <SettingsActivityCard />
        {others.length > 0 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setSigningOutOthers(true)}
            className="h-11 w-full border-error-500 type-heading-sm text-error-500 hover:bg-error-100 hover:text-error-700"
          >
            Sign out of all other devices
          </Button>
        )}
      </div>
      {signingOutOthers && (
        <SignOutOthersDialog
          current={devices?.find((device) => device.current)}
          others={others}
          onClose={() => setSigningOutOthers(false)}
        />
      )}
    </div>
  );
}
