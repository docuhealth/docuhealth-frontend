import { FingerprintIcon, LockKeyIcon, TimerIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CardSkeleton } from "@/components/dashboard/skeletons";
import { Switch } from "@/components/ui/switch";
import {
  defaultSecuritySettings,
  type SecuritySettings,
  securitySettingsQuery,
  useSaveSecuritySettings,
} from "@/features/patient/api/pending-settings";
import { AutoLockDialog } from "@/features/patient/components/auto-lock-dialog";
import { RecordList, SectionLabel } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { autoLockSummary } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";

// TODO(api): Face ID / fingerprint, passkeys and auto-lock are the mobile app's. The web shows
// them as the design does; nothing stores them yet (see `pending-settings.ts`).

const switches = [
  {
    key: "biometrics",
    icon: <FingerprintIcon />,
    title: "Face ID / fingerprint",
    detail: "Unlock the app with biometrics",
  },
  {
    key: "passkey",
    icon: <LockKeyIcon />,
    title: "Passkey",
    detail: "Sign in without a password",
  },
] as const;

/** SIGN-IN: biometrics and passkey switches, and the auto-lock time. */
export function SettingsSignInCard() {
  const { data: settings, isError } = useQuery(securitySettingsQuery());
  const save = useSaveSecuritySettings();
  const [choosingLock, setChoosingLock] = useState(false);

  // Shown as saved until the change goes through; a failed load shows the defaults.
  const current = settings ?? defaultSecuritySettings;
  const shown = save.isPending && save.variables ? save.variables : current;

  const change = (next: SecuritySettings, onDone?: () => void) =>
    save.mutate(next, {
      onSuccess: () => {
        toast.success("Your sign-in settings are saved.");
        onDone?.();
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <section aria-label="Sign-in" className="flex flex-col gap-2">
      <SectionLabel>Sign-in</SectionLabel>
      {!settings && !isError ? (
        <div className="rounded-xl border bg-card px-4">
          <CardSkeleton lines={3} />
        </div>
      ) : (
        <RecordList label="Sign-in">
          {switches.map((row) => {
            const id = `sign-in-${row.key}`;
            return (
              <SettingRow
                key={row.key}
                icon={row.icon}
                title={row.title}
                detail={row.detail}
                titleFor={id}
                control={
                  <Switch
                    id={id}
                    aria-describedby={`${id}-detail`}
                    checked={shown[row.key]}
                    disabled={save.isPending}
                    onCheckedChange={(checked) => change({ ...current, [row.key]: checked })}
                  />
                }
              />
            );
          })}
          <SettingRow
            icon={<TimerIcon />}
            title="Auto-lock"
            detail={autoLockSummary(shown.autoLock)}
            onClick={() => setChoosingLock(true)}
          />
        </RecordList>
      )}
      {choosingLock && (
        <AutoLockDialog
          value={current.autoLock}
          pending={save.isPending}
          onClose={() => setChoosingLock(false)}
          onSave={(autoLock) =>
            autoLock === current.autoLock
              ? setChoosingLock(false)
              : change({ ...current, autoLock }, () => setChoosingLock(false))
          }
        />
      )}
    </section>
  );
}
