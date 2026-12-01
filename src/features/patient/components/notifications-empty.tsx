import { BellIcon } from "@phosphor-icons/react";

/** The notifications popover with nothing in it. */
export function NotificationsEmpty() {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="mb-2 grid size-16 place-content-center rounded-full border bg-card text-fg-caption shadow-sm">
        <BellIcon className="size-7" aria-hidden />
      </span>
      <p className="type-body-sm-tight-semibold text-fg-heading">You’re all caught up!</p>
      <p className="max-w-60 type-caption text-fg-caption">
        We’ll let you know when there’s something new.
      </p>
    </div>
  );
}
