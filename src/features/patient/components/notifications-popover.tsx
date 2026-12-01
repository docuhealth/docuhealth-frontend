import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { type ReactElement, useState } from "react";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  type NotificationCategory,
  notificationsQuery,
  type PatientNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/features/patient/api/pending-notifications";
import { NotificationRow } from "@/features/patient/components/notification-row";
import { NotificationsEmpty } from "@/features/patient/components/notifications-empty";
import {
  groupNotifications,
  NOTIFICATIONS_SHOWN,
  notificationFilters,
  unreadCount,
} from "@/features/patient/lib/notifications";
import { getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * The top bar's notifications, opened by `children` (the bell button): filter chips, the latest
 * grouped by day, "Mark all as read", and links to the Notifications settings and to all of them.
 * TODO(api): from `pending-notifications.ts`, empty off the mock server.
 */
export function NotificationsPopover({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationCategory | "all">("all");
  const [showAll, setShowAll] = useState(false);
  const { data, isError } = useQuery(notificationsQuery());
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const navigate = useNavigate();

  const items = data ?? (isError ? [] : undefined);
  const filtered = items?.filter((item) => filter === "all" || item.category === filter) ?? [];
  const shown = showAll ? filtered : filtered.slice(0, NOTIFICATIONS_SHOWN);
  const unread = items ? unreadCount(items) : 0;

  const openOne = (item: PatientNotification) => {
    // Opening it matters more than marking it read, which isn't in the API yet.
    if (!item.read) markRead.mutate(item.id);
    setOpen(false);
    switch (item.kind) {
      case "lab_result":
        return void navigate({ to: "/patient/health/results" });
      case "scan_report":
        return void navigate({ to: "/patient/health/scans" });
      case "sign_in":
        return void navigate({ to: "/patient/settings", search: { tab: "security" } });
      case "appointment":
        return void navigate({ to: "/patient/appointments" });
      case "bill":
        return void navigate({ to: "/patient/bills" });
      case "record_shared":
        return void navigate({ to: "/patient/sharing" });
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setShowAll(false);
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Notifications"
        className="w-[26rem] max-w-[calc(100vw-2rem)] gap-0 rounded-xl p-0"
      >
        <header className="flex flex-col gap-3 border-b px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-h5 text-fg-heading">Notifications</h2>
            {unread > 0 && (
              <button
                type="button"
                disabled={markAll.isPending}
                onClick={() =>
                  markAll.mutate(undefined, {
                    onError: (error) => toast.error(getErrorMessage(error)),
                  })
                }
                className="type-link-sm text-primary hover:underline disabled:opacity-60"
              >
                Mark all as read
              </button>
            )}
          </div>
          <fieldset aria-label="Show" className="flex flex-wrap gap-1.5">
            {notificationFilters.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => {
                  setFilter(option.value);
                  setShowAll(false);
                }}
                className={cn(
                  "rounded-full px-3 py-1 type-caption-medium transition-colors",
                  filter === option.value
                    ? "bg-fg-heading text-white"
                    : "bg-card text-fg-heading ring-1 ring-line hover:ring-fg-caption/40",
                )}
              >
                {option.label}
              </button>
            ))}
          </fieldset>
        </header>

        <div className="max-h-[min(28rem,60svh)] overflow-y-auto">
          {!items ? (
            <ListSkeleton rows={3} className="p-4" />
          ) : shown.length === 0 ? (
            <NotificationsEmpty />
          ) : (
            groupNotifications(shown).map((group) => (
              <section key={group.label} aria-label={group.label}>
                <p className="px-4 pt-3 pb-1 type-caption-medium tracking-wide text-fg-caption uppercase">
                  {group.label}
                </p>
                <ul className="flex flex-col">
                  {group.items.map((item) => (
                    <NotificationRow
                      key={item.id}
                      notification={item}
                      onOpen={() => openOne(item)}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t px-4 py-3">
          <Link
            to="/patient/settings"
            search={{ tab: "notifications" }}
            onClick={() => setOpen(false)}
            className="type-link-sm text-primary hover:underline"
          >
            Notification settings
          </Link>
          {!showAll && filtered.length > shown.length && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="type-link-sm text-primary hover:underline"
            >
              View all
            </button>
          )}
        </footer>
      </PopoverContent>
    </Popover>
  );
}
