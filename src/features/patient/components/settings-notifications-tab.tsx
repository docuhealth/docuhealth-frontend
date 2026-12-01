import { CheckIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Switch } from "@/components/ui/switch";
import {
  defaultNotificationSettings,
  type NotificationSettings,
  notificationSettingsQuery,
  useSaveNotificationSettings,
} from "@/features/patient/api/pending-settings";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { notificationChannels, notificationGroups } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

// TODO(api): no notification preferences in the API yet; see `pending-settings.ts`.

/**
 * Notifications: the channels (push, SMS, email) as chips, then a card of switches per area.
 * Account & security alerts are always on.
 */
export function SettingsNotificationsTab() {
  const { data: settings, isError } = useQuery(notificationSettingsQuery());
  const save = useSaveNotificationSettings();

  if (!settings && !isError) return <ListSkeleton />;
  const current = settings ?? defaultNotificationSettings;
  // While a change saves, show where it's going.
  const shown = save.isPending && save.variables ? save.variables : current;

  const change = (next: NotificationSettings) =>
    save.mutate(next, {
      onSuccess: () => toast.success("Your notification settings are saved."),
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  const columns = [notificationGroups.slice(0, 2), notificationGroups.slice(2)];

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Channels" className="flex flex-col gap-2">
        <SectionLabel>Channels</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {notificationChannels.map((channel) => {
            const on = shown.channels[channel.key];
            return (
              <button
                key={channel.key}
                type="button"
                aria-pressed={on}
                disabled={save.isPending}
                onClick={() =>
                  change({ ...current, channels: { ...current.channels, [channel.key]: !on } })
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 transition-colors disabled:opacity-60",
                  on
                    ? "bg-fg-heading type-body-sm-medium text-white"
                    : "bg-card type-body-sm-regular text-fg-heading ring-1 ring-line hover:ring-fg-caption/40",
                )}
              >
                {on && <CheckIcon aria-hidden weight="bold" className="size-3.5" />}
                {channel.label}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {columns.map((groups, column) => (
          <div key={column} className="flex flex-col gap-6">
            {groups.map((group) => (
              <section key={group.title} aria-label={group.title} className="flex flex-col gap-2">
                <SectionLabel>{group.title}</SectionLabel>
                <ul className="flex flex-col divide-y rounded-xl border bg-card">
                  {group.rows.map((row) => {
                    const id = `notify-${row.topic ?? row.title.replaceAll(" ", "-")}`;
                    const topic = row.topic;
                    return (
                      <li key={row.title} className="flex items-center gap-4 px-4 py-3">
                        <div className="flex min-w-0 flex-1 flex-col">
                          <label htmlFor={id} className="type-body-sm-medium text-fg-heading">
                            {row.title}
                          </label>
                          <p id={`${id}-text`} className="type-caption text-fg-caption">
                            {row.text}
                          </p>
                        </div>
                        <Switch
                          id={id}
                          aria-describedby={`${id}-text`}
                          checked={topic ? shown.topics[topic] : true}
                          disabled={!topic || save.isPending}
                          onCheckedChange={(checked) =>
                            topic &&
                            change({ ...current, topics: { ...current.topics, [topic]: checked } })
                          }
                          // Always on: shown as on, not greyed out like a disabled switch.
                          className={cn(!topic && "data-disabled:opacity-100")}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
