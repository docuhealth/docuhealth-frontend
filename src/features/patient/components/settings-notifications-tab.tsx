import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { EmptyState } from "@/components/empty-state";
import { Switch } from "@/components/ui/switch";
import {
  userSettingsQuery,
  useResetSettings,
  useUpdateSettings,
} from "@/features/patient/api/user-settings";
import { PushBrowserRow } from "@/features/patient/components/push-browser-row";
import { SectionLabel } from "@/features/patient/components/patient-ui";
import { notificationSwitches } from "@/features/patient/lib/settings";
import { getErrorMessage } from "@/lib/api";

/**
 * Notifications, from the account's settings (`GET /api/auth/settings`): this browser, the Push
 * switch, then a card of switches per area. Every notification still lands in the bell's list;
 * the switches only choose which are also pushed.
 */
export function SettingsNotificationsTab() {
  const { data: settings, isError, error } = useQuery(userSettingsQuery());
  const update = useUpdateSettings();
  const reset = useResetSettings();

  if (isError) {
    return (
      <EmptyState
        compact
        title="We couldn’t load your settings."
        description={getErrorMessage(error)}
      />
    );
  }
  if (!settings) return <ListSkeleton />;

  // While a change saves, show where it's going.
  const pending = update.isPending ? (update.variables ?? {}) : {};
  const shown = settings.map((setting) =>
    setting.key in pending ? { ...setting, value: pending[setting.key] } : setting,
  );
  const { push, groups } = notificationSwitches(shown);
  const busy = update.isPending || reset.isPending;

  const change = (key: string, value: boolean) =>
    update.mutate(
      { [key]: value },
      {
        onSuccess: () => toast.success("Your notification settings are saved."),
        onError: (failure) => toast.error(getErrorMessage(failure)),
      },
    );

  const rowsOf = (rows: { key: string; title: string; text: string; on: boolean }[]) =>
    rows.map((row) => {
      const id = `notify-${row.key}`;
      return (
        <li key={row.key} className="flex items-center gap-4 px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <label htmlFor={id} className="type-body-sm-medium text-fg-heading">
              {row.title}
            </label>
            {row.text && (
              <p id={`${id}-text`} className="type-caption text-fg-caption">
                {row.text}
              </p>
            )}
          </div>
          <Switch
            id={id}
            aria-describedby={row.text ? `${id}-text` : undefined}
            checked={row.on}
            disabled={busy || (row.key !== push?.key && push?.on === false)}
            onCheckedChange={(checked) => change(row.key, checked)}
          />
        </li>
      );
    });

  return (
    <div className="flex flex-col gap-6">
      <PushBrowserRow />

      {push && (
        <section aria-label="Push notifications" className="flex flex-col gap-2">
          <SectionLabel>Push notifications</SectionLabel>
          <ul className="flex flex-col divide-y rounded-xl border bg-card">
            {rowsOf([
              {
                key: push.key,
                title: "Push notifications",
                text: "Appointment confirmations and failed payments always come when this is on.",
                on: push.on,
              },
            ])}
          </ul>
        </section>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title} className="flex flex-col gap-2">
            <SectionLabel>{group.title}</SectionLabel>
            <ul className="flex flex-col divide-y rounded-xl border bg-card">
              {rowsOf(group.rows)}
            </ul>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-caption">
          Every notification still shows under the bell; these choose which are also pushed.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            reset.mutate("notifications", {
              onSuccess: () => toast.success("Notification settings are back to their defaults."),
              onError: (failure) => toast.error(getErrorMessage(failure)),
            })
          }
          className="type-link-sm text-primary hover:underline disabled:opacity-60"
        >
          Reset to defaults
        </button>
      </div>
    </div>
  );
}
