import {
  BellIcon,
  CaretDownIcon,
  CaretLeftIcon,
  ListIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PersonAvatar } from "@/components/dashboard/person-avatar";
import { OfflineBanner } from "@/components/dashboard/offline-banner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { useSidebar } from "@/components/ui/sidebar";
import { unreadNotificationsQuery } from "@/features/patient/api/notifications";
import { NotificationsPopover } from "@/features/patient/components/notifications-popover";
import type { PageHeadingValue } from "@/features/patient/components/page-heading";
import { WhoseRecordMenu } from "@/features/patient/components/whose-record-menu";
import { notYet } from "@/features/patient/lib/not-yet";
import { isOther, type ViewedState } from "@/features/patient/lib/profiles";
import { useLogOut } from "@/hooks/use-log-out";
import type { ActiveProfile } from "@/stores/active-profile-store";

/**
 * The patient's top bar: a back arrow on record pages, the page's title over a line (their HIN,
 * counts, or where back goes); search; notifications; and the avatar (theirs, or the initials of
 * whoever's record is showing), which opens "Whose record?" with Settings and Log out under it.
 */
export function PatientTopBar({
  heading,
  name,
  hin,
  viewed,
  current,
  menuOpen,
  onMenuOpenChange,
  onSwitch,
}: {
  heading: PageHeadingValue;
  name: string;
  hin: string;
  viewed: ViewedState;
  current: ActiveProfile;
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
  onSwitch: (profile: ActiveProfile) => void;
}) {
  const logOut = useLogOut();
  const { toggleSidebar } = useSidebar();
  const unread = useQuery(unreadNotificationsQuery()).data ?? 0;

  return (
    <>
      <header className="sticky top-0 z-10 flex h-20 items-center gap-3 bg-card px-4 sm:px-8">
        <Button
          variant="ghost"
          size="icon-lg"
          className="-ml-2 md:hidden"
          aria-label="Open menu"
          onClick={toggleSidebar}
        >
          <ListIcon className="size-6" />
        </Button>
        {heading.back && (
          <Button variant="ghost" size="icon" asChild className="-ml-2 shrink-0">
            <Link to={heading.back.to} params={heading.back.params} aria-label={heading.back.label}>
              <CaretLeftIcon className="size-5" />
            </Link>
          </Button>
        )}
        <div className="flex min-w-0 flex-col">
          <p className="truncate type-title-sm text-fg-heading">{heading.title}</p>
          {/* A list page keeps its counts under the title; a detail page says where back goes. */}
          {(heading.subtitle ?? heading.back?.label) && (
            <p className="truncate type-caption text-fg-caption">
              {heading.subtitle ?? heading.back?.label}
            </p>
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-3">
          {/* TODO(api): no search across a patient's records yet. */}
          <button
            type="button"
            onClick={notYet("Search")}
            className="hidden h-10 w-64 items-center gap-2 rounded-full bg-surface px-4 type-body-sm-regular text-fg-caption ring-1 ring-line lg:flex"
          >
            <MagnifyingGlassIcon className="size-4" />
            Search DocuHealth
          </button>
          <NotificationsPopover>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-9 rounded-full ring-1 ring-line"
              aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            >
              <BellIcon className="size-5" />
              {unread > 0 && (
                <span
                  aria-hidden
                  className="absolute top-1.5 right-2 size-2 rounded-full bg-error-500 ring-2 ring-card"
                />
              )}
            </Button>
          </NotificationsPopover>
          <Separator orientation="vertical" className="h-5! bg-divider" />
          <DropdownMenu open={menuOpen} onOpenChange={onMenuOpenChange}>
            <DropdownMenuTrigger
              className="flex items-center gap-1 rounded-full"
              aria-label="Whose record? Account menu"
            >
              <PersonAvatar
                name={isOther(viewed) ? viewed.name : name}
                src={null}
                size="sm"
                online
              />
              <CaretDownIcon className="size-4 text-fg-caption" aria-hidden />
            </DropdownMenuTrigger>
            <WhoseRecordMenu
              name={name}
              hin={hin}
              current={current}
              onSwitch={onSwitch}
              onLogOut={() => void logOut()}
            />
          </DropdownMenu>
        </div>
      </header>
      <OfflineBanner />
    </>
  );
}
