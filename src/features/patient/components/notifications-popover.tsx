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
  unreadNotificationsQuery,
  useMarkAllNotificationsRead,
} from "@/features/patient/api/notifications";
import { NotificationRow } from "@/features/patient/components/notification-row";
import { NotificationsEmpty } from "@/features/patient/components/notifications-empty";
import {
  groupNotifications,
  NOTIFICATIONS_SHOWN,
  notificationFilters,
} from "@/features/patient/lib/notifications";
import { getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * The top bar's notifications, opened by `children` (the bell button): filter chips (asked of the
 * API by category), the latest grouped by day, "Mark all as read", and links to the Notifications
 * settings and to all of them. A row opens what it's about through `/patient/notifications/open`,
 * which marks it read: the same page a tapped push opens.
 */
export function NotificationsPopover({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationCategory | "all">("all");
  const [showAll, setShowAll] = useState(false);
  const { data, isError } = useQuery({ ...notificationsQuery(filter), enabled: open });
  const unread = useQuery(unreadNotificationsQuery()).data ?? 0;
  const markAll = useMarkAllNotificationsRead();
  const navigate = useNavigate();

  const filtered = data ?? [];
  const loading = !data && !isError;
  const shown = showAll ? filtered : filtered.slice(0, NOTIFICATIONS_SHOWN);

  const openOne = (item: PatientNotification) => {
    setOpen(false);
    void navigate({
      to: "/patient/notifications/open",
      search: { type: item.target ?? "", id: item.targetId ?? "", notification: item.id },
    });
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
      {/* Under the bell, lined up with its right edge; on a phone, as wide as the screen less 16px
          each side, so it sits centred whatever is beside the bell. */}
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={16}
        aria-label="Notifications"
        className="w-[26rem] max-w-[calc(100vw-2rem)] gap-0 rounded-xl p-0 max-sm:w-[calc(100vw-2rem)]"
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
          {loading ? (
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
