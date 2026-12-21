import { BellRingingIcon, ChatCircleDotsIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ProfileCard } from "@/components/dashboard/profile-card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { userSettingsQuery, useUpdateSettings } from "@/features/patient/api/user-settings";
import { SettingRow } from "@/features/patient/components/setting-row";
import { PUSH_SETTING } from "@/features/patient/lib/settings";
import { usePush } from "@/features/patient/lib/use-push";
import { getErrorMessage } from "@/lib/api";

const browserLines = {
  ask: "Allow notifications here to get chat alerts on this computer.",
  install: "On iPhone and iPad, alerts work once DocuHealth is on your home screen.",
  on: "Alerts are on for this browser.",
  blocked: "Notifications are blocked for this site in your browser's settings.",
  unsupported: "This browser can't show notifications.",
} as const;

/**
 * Staff Settings' "Chat alerts": the account's push switch (`notifications.channel.push`, off
 * stops every chat alert on every device) and this browser's permission. With either off, new
 * messages still show in Messages as the page refreshes.
 */
export function ChatAlertsCard() {
  const settings = useQuery(userSettingsQuery());
  const update = useUpdateSettings();
  const { state, busy, turnOn } = usePush();
  const setting = settings.data?.find((each) => each.key === PUSH_SETTING);
  const on = setting?.value === true;

  return (
    <ProfileCard
      title="Chat alerts"
      description="A notification when a patient messages you or your unit."
    >
      <ul className="divide-y">
        <SettingRow
          icon={<ChatCircleDotsIcon />}
          title="Chat alerts"
          titleFor="chatAlerts"
          wrap
          detail={
            settings.isError
              ? "Couldn't load this setting."
              : on
                ? "On for every device you sign in on."
                : "Off: new messages only show in Messages."
          }
          control={
            <Switch
              id="chatAlerts"
              aria-describedby="chatAlerts-detail"
              checked={on}
              disabled={!setting || update.isPending}
              onCheckedChange={(checked) =>
                update.mutate(
                  { [PUSH_SETTING]: checked },
                  { onError: (error) => toast.error(getErrorMessage(error)) },
                )
              }
            />
          }
        />
        {state && state !== "off" && (
          <SettingRow
            icon={<BellRingingIcon />}
            title="This browser"
            wrap
            detail={browserLines[state]}
            control={
              state === "ask" ? (
                <Button size="sm" loading={busy} onClick={() => void turnOn()}>
                  Turn on
                </Button>
              ) : undefined
            }
          />
        )}
      </ul>
    </ProfileCard>
  );
}
